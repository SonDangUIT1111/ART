import "server-only";
import { db } from "@/lib/db";
import {
  calculateOrder,
  type PriceTable,
  type PricingInput,
} from "@/lib/pricing";
import type { CreateOrderData } from "@/lib/validation/order";
import type { OrderType } from "@/generated/prisma/enums";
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

export async function loadPriceTable(): Promise<PriceTable> {
  await verifySession();
  const items = await db.priceItem.findMany();
  return Object.fromEntries(items.map((i) => [i.key, i.price])) as PriceTable;
}

/**
 * Creates an order in one transaction: finds or creates the customer by phone,
 * prices the order on the server, assigns a code and records the deposit.
 */
export async function createOrder(data: CreateOrderData) {
  await verifySession();
  return db.$transaction(async (tx) => {
    const items = await tx.priceItem.findMany();
    const table = Object.fromEntries(
      items.map((i) => [i.key, i.price]),
    ) as PriceTable;
    const price = calculateOrder(toPricingInput(data), table);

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
