import "server-only";
import { db } from "@/lib/db";
import {
  calculateOrder,
  orderBalance,
  type OrderType,
  type PriceTable,
  type PricingInput,
} from "@/lib/pricing";
import { canTransition, normalizePhone, type OrderStatus } from "@/lib/orders";
import type { CreateOrderData } from "@/lib/validation/order";
import type { Prisma } from "@/generated/prisma/client";
import { verifySession } from "./session";

const CODE_PREFIX: Record<OrderType, string> = {
  DECAL: "DC",
  BANNER: "BR",
  SIGNBOARD: "BH",
  OTHER: "KH",
};

function toPricingInput(data: CreateOrderData): PricingInput {
  const common = {
    quantity: data.quantity,
    extraCost: data.extraCost,
    discount: data.discount,
  };
  switch (data.type) {
    case "OTHER":
      return { ...common, type: "OTHER", unitPrice: data.unitPrice };
    case "SIGNBOARD":
      return {
        ...common,
        type: "SIGNBOARD",
        widthCm: data.width,
        heightCm: data.height,
        options: data.options,
      };
    default:
      return { ...common, type: data.type, widthCm: data.width, heightCm: data.height };
  }
}

function toPriceTable(items: { key: string; price: number }[]): PriceTable {
  return Object.fromEntries(items.map((i) => [i.key, i.price])) as PriceTable;
}

export async function loadPriceTable(): Promise<PriceTable> {
  await verifySession();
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
      throw new Error("Tiền cọc không được lớn hơn thành tiền.");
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
        widthCm: data.type === "OTHER" ? null : data.width,
        heightCm: data.type === "OTHER" ? null : data.height,
        quantity: data.quantity,
        options: data.type === "SIGNBOARD" ? data.options : undefined,
        priceKey: price.priceKey,
        unitPrice: price.unitPrice,
        extraCost: price.extraCost,
        subtotal: price.subtotal,
        discount: price.discount,
        total: price.total,
        note: data.note,
        imageUrl: data.imageUrl,
        dueDate: data.dueDate,
        payments:
          data.deposit > 0
            ? { create: { amount: data.deposit, kind: "DEPOSIT" } }
            : undefined,
      },
      include: { customer: true, payments: true },
    });
  });
}

export type OrderFilters = {
  type?: OrderType;
  status?: OrderStatus;
  q?: string;
};

export async function listOrders(filters: OrderFilters) {
  await verifySession();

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
  const order = await db.order.findUnique({
    where: { id },
    include: { customer: true, payments: { orderBy: { paidAt: "asc" } } },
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
