import "server-only";
import { db } from "@/lib/db";
import {
  PRICE_KEYS,
  calculateOrder,
  orderBalance,
  type OrderType,
  type PriceKey,
  type PricingResult,
  type PriceTable,
} from "@/lib/pricing";
import { canTransition, normalizePhone, type OrderStatus } from "@/lib/orders";
import { formatVnd } from "@/lib/money";
import type { CreateOrderData } from "@/lib/validation/order";
import { toPricingInput } from "@/lib/validation/order-form";
import type { Prisma } from "@/generated/prisma/client";
import { verifySession } from "./session";
import { shopCache } from "./cache";
import { deleteOrderImages } from "./blob";

const CODE_PREFIX: Record<OrderType, string> = {
  DECAL: "DC",
  BANNER: "BR",
  SIGNBOARD: "BH",
  OTHER: "KH",
};


function toPriceTable(items: { key: string; price: number }[]): PriceTable {
  return Object.fromEntries(items.map((i) => [i.key, i.price])) as PriceTable;
}

/** A user-facing order error: its message is safe to show in the form. */
export class OrderError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "OrderError";
  }
}

/**
 * Prices for re-pricing an existing order: today's table, overridden by what
 * the order was charged at creation. Editing a note or a size never picks up
 * a price change; only an option the order did not have uses today's price.
 */
export function snapshotPriceTable(
  table: PriceTable,
  order: { priceKey: string | null; unitPrice: number; footer: number; delivery: number },
): PriceTable {
  const merged: PriceTable = { ...table };
  if (order.priceKey) merged[order.priceKey as PriceKey] = order.unitPrice;
  if (order.footer > 0) merged[PRICE_KEYS.signFooter] = order.footer;
  if (order.delivery > 0) merged[PRICE_KEYS.signDelivery] = order.delivery;
  return merged;
}

/** Columns shared by create and update, from validated input and its price. */
function imageRows(data: CreateOrderData) {
  return [
    ...data.noteImages.map((url, i) => ({ kind: "NOTE" as const, url, sortOrder: i })),
    ...data.previewImages.map((url, i) => ({ kind: "PREVIEW" as const, url, sortOrder: i })),
  ];
}

function orderColumns(data: CreateOrderData, price: PricingResult) {
  return {
    widthCm: data.type === "OTHER" ? null : data.width,
    heightCm: data.type === "OTHER" ? null : data.height,
    quantity: data.quantity,
    priceKey: price.priceKey,
    unitPrice: price.unitPrice,
    footer: price.footer,
    delivery: price.delivery,
    extraCost: price.extraCost,
    subtotal: price.subtotal,
    discount: price.discount,
    total: price.total,
  };
}

export async function loadPriceTable(): Promise<PriceTable> {
  await verifySession();
  return readPriceTable();
}

async function readPriceTable(): Promise<PriceTable> {
  "use cache: remote";
  shopCache();
  return toPriceTable(await db.priceItem.findMany());
}

/**
 * Creates an order in one transaction: finds or creates the customer by phone,
 * prices the order on the server, assigns a code and records the deposit.
 */
export async function createOrder(data: CreateOrderData) {
  await verifySession();
  return db.$transaction(async (tx) => {
    const price = calculateOrder(
      toPricingInput(data),
      toPriceTable(await tx.priceItem.findMany()),
    );

    if (data.deposit > price.total) {
      throw new OrderError("Tiền cọc không được lớn hơn thành tiền.");
    }

    const customer = await tx.customer.upsert({
      where: { phone: data.customer.phone },
      update: { name: data.customer.name },
      create: { phone: data.customer.phone, name: data.customer.name },
    });

    const counter = await tx.orderCounter.upsert({
      where: { type: data.type },
      update: { value: { increment: 1 } },
      create: { type: data.type, value: 1 },
    });
    const code = `${CODE_PREFIX[data.type]}-${String(counter.value).padStart(4, "0")}`;

    return tx.order.create({
      data: {
        code,
        type: data.type,
        customerId: customer.id,
        ...orderColumns(data, price),
        options: data.type === "SIGNBOARD" ? data.options : undefined,
        note: data.note,
        dueDate: data.dueDate,
        images: { create: imageRows(data) },
        payments:
          data.deposit > 0
            ? { create: { amount: data.deposit, kind: "DEPOSIT" } }
            : undefined,
      },
      include: { customer: true, payments: true },
    });
  });
}

/**
 * Edits an order in one transaction. The type and code never change; the
 * order is re-priced with its snapshotted prices, and the new total may not
 * drop below what the customer has already paid.
 */
export async function updateOrder(id: string, data: CreateOrderData) {
  await verifySession();
  const result = await db.$transaction(async (tx) => {
    // Same row lock as payments, so an edit and a payment cannot race.
    const locked = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM "Order" WHERE id = ${id} FOR UPDATE`;
    if (locked.length === 0) throw new OrderError("Không tìm thấy đơn.");

    const order = await tx.order.findUniqueOrThrow({
      where: { id },
      include: { payments: { select: { amount: true } }, images: { select: { url: true } } },
    });
    if (order.status === "CANCELLED") {
      throw new OrderError("Đơn đã huỷ. Mở lại đơn trước khi sửa.");
    }
    if (order.type !== data.type) {
      throw new OrderError("Không đổi được loại đơn.");
    }

    const price = calculateOrder(
      toPricingInput(data),
      snapshotPriceTable(toPriceTable(await tx.priceItem.findMany()), order),
    );
    const paid = order.payments.reduce((sum, p) => sum + p.amount, 0);
    if (price.total < paid) {
      throw new OrderError(
        `Thành tiền mới (${formatVnd(price.total)}) nhỏ hơn số khách đã trả (${formatVnd(paid)}). Xoá bớt khoản thanh toán trước.`,
      );
    }

    const customer = await tx.customer.upsert({
      where: { phone: data.customer.phone },
      update: { name: data.customer.name },
      create: { phone: data.customer.phone, name: data.customer.name },
    });

    const updated = await tx.order.update({
      where: { id },
      data: {
        customerId: customer.id,
        ...orderColumns(data, price),
        options: data.type === "SIGNBOARD" ? data.options : undefined,
        note: data.note ?? null,
        dueDate: data.dueDate ?? null,
        images: { deleteMany: {}, create: imageRows(data) },
      },
    });
    const kept = new Set([...data.noteImages, ...data.previewImages]);
    return { updated, removed: order.images.map((i) => i.url).filter((url) => !kept.has(url)) };
  });
  // Only after the edit is saved, so a failed edit never loses an image.
  await deleteOrderImages(result.removed);
  return result.updated;
}

/** The order plus the price table the edit form previews with. */
export async function getOrderForEdit(id: string) {
  const order = await getOrder(id);
  if (!order) return null;
  const table = snapshotPriceTable(await loadPriceTable(), order);
  return { order, priceTable: table };
}

export type OrderFilters = {
  type?: OrderType;
  status?: OrderStatus;
  q?: string;
};

export async function listOrders(filters: OrderFilters) {
  await verifySession();
  return readOrders(filters);
}

async function readOrders(filters: OrderFilters) {
  "use cache: remote";
  shopCache();

  const where: Prisma.OrderWhereInput = {};
  if (filters.type) where.type = filters.type;
  if (filters.status) where.status = filters.status;

  const q = filters.q?.trim();
  if (q) {
    const phone = normalizePhone(q);
    where.OR = [
      { code: { contains: q, mode: "insensitive" } },
      { customer: { name: { contains: q, mode: "insensitive" } } },
      ...(/^\d{3,}$/.test(phone) ? [{ customer: { phone: { contains: phone } } }] : []),
    ];
  }

  const orders = await db.order.findMany({
    where,
    include: { customer: true, payments: { select: { amount: true } } },
    // Soonest due first, then newest.
    orderBy: [{ dueDate: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }],
    take: 100,
  });

  return orders.map((o) => ({ ...o, balance: orderBalance(o) }));
}

/** Counts per status for the filter tabs (ignores the status filter itself). */
export async function countOrdersByStatus(filters: Omit<OrderFilters, "status" | "q">) {
  await verifySession();
  return readCountOrdersByStatus(filters);
}

async function readCountOrdersByStatus(filters: Omit<OrderFilters, "status" | "q">) {
  "use cache: remote";
  shopCache();
  const rows = await db.order.groupBy({
    by: ["status"],
    where: filters.type ? { type: filters.type } : {},
    _count: true,
  });
  return Object.fromEntries(rows.map((r) => [r.status, r._count])) as Partial<
    Record<OrderStatus, number>
  >;
}

export async function getOrder(id: string) {
  await verifySession();
  return readOrder(id);
}

async function readOrder(id: string) {
  "use cache: remote";
  shopCache();
  const order = await db.order.findUnique({
    where: { id },
    include: {
      customer: true,
      payments: { orderBy: { paidAt: "asc" } },
      images: { orderBy: { sortOrder: "asc" } },
    },
  });
  if (!order) return null;
  const paid = order.payments.reduce((sum, p) => sum + p.amount, 0);
  return { ...order, paid, balance: orderBalance(order) };
}

export async function updateOrderStatus(id: string, to: OrderStatus) {
  await verifySession();
  return db.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id }, select: { status: true } });
    if (!order) throw new Error("Không tìm thấy đơn.");
    if (!canTransition(order.status, to)) {
      throw new Error("Không thể chuyển sang trạng thái này.");
    }
    return tx.order.update({ where: { id }, data: { status: to } });
  });
}

/** For the new-order form: is this phone an existing customer, and what do they owe? */
export async function findCustomerByPhone(rawPhone: string) {
  await verifySession();
  return readCustomerByPhone(rawPhone);
}

async function readCustomerByPhone(rawPhone: string) {
  "use cache: remote";
  shopCache();
  const phone = normalizePhone(rawPhone);
  if (!/^\+?\d{8,12}$/.test(phone)) return null;

  const customer = await db.customer.findUnique({
    where: { phone },
    include: {
      orders: { select: { total: true, status: true, payments: { select: { amount: true } } } },
    },
  });
  if (!customer) return null;

  const debt = customer.orders.reduce((sum, o) => sum + orderBalance(o), 0);
  return { name: customer.name, phone: customer.phone, debt };
}
