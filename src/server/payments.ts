import "server-only";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import type { PaymentMethod, Prisma } from "@/generated/prisma/client";
import { verifySession } from "./session";

export class PaymentError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PaymentError";
  }
}

type Tx = Prisma.TransactionClient;

/**
 * Locks the orders for the rest of the transaction and returns what each one
 * still owes, so two payments made at the same moment cannot overpay.
 */
async function lockBalances(tx: Tx, orderIds: string[]) {
  const rows = await tx.$queryRaw<
    { id: string; code: string; customerId: string; status: string; total: number }[]
  >`SELECT id, code, "customerId", status::text AS status, total
    FROM "Order" WHERE id = ANY(${orderIds}) ORDER BY id FOR UPDATE`;

  const paid = await tx.payment.groupBy({
    by: ["orderId"],
    where: { orderId: { in: orderIds } },
    _sum: { amount: true },
  });
  const paidBy = new Map(paid.map((p) => [p.orderId, p._sum.amount ?? 0]));

  return rows.map((r) => ({ ...r, balance: r.total - (paidBy.get(r.id) ?? 0) }));
}

/** Records one payment on one order. The date is the server time of the call. */
export async function recordPayment(
  orderId: string,
  input: { amount: number; method: PaymentMethod; note?: string },
) {
  await verifySession();
  if (!Number.isInteger(input.amount) || input.amount <= 0) {
    throw new PaymentError("Số tiền phải lớn hơn 0.");
  }

  return db.$transaction(async (tx) => {
    const [order] = await lockBalances(tx, [orderId]);
    if (!order) throw new PaymentError("Không tìm thấy đơn.");
    if (order.status === "CANCELLED") throw new PaymentError("Đơn đã huỷ, không ghi nhận thanh toán.");
    if (order.balance <= 0) throw new PaymentError("Đơn này đã trả đủ.");
    if (input.amount > order.balance) {
      throw new PaymentError("Số tiền lớn hơn số còn nợ của đơn.");
    }

    return tx.payment.create({
      data: { orderId, amount: input.amount, method: input.method, note: input.note, kind: "PAYMENT" },
    });
  });
}

/**
 * Pays off several orders of one customer in full, in one transaction.
 * Each order gets its own Payment row, sharing one batchId.
 */
export async function payOrdersInFull(
  customerId: string,
  orderIds: string[],
  input: { method: PaymentMethod; note?: string },
) {
  await verifySession();
  const ids = [...new Set(orderIds)];
  if (ids.length === 0) throw new PaymentError("Chọn ít nhất một đơn.");

  return db.$transaction(async (tx) => {
    const orders = await lockBalances(tx, ids);
    if (orders.length !== ids.length) throw new PaymentError("Có đơn không tồn tại.");

    for (const o of orders) {
      if (o.customerId !== customerId) throw new PaymentError(`Đơn ${o.code} không thuộc khách này.`);
      if (o.status === "CANCELLED") throw new PaymentError(`Đơn ${o.code} đã huỷ.`);
      if (o.balance <= 0) throw new PaymentError(`Đơn ${o.code} đã trả đủ.`);
    }

    const batchId = ids.length > 1 ? randomUUID() : null;
    const paidAt = new Date();
    await tx.payment.createMany({
      data: orders.map((o) => ({
        orderId: o.id,
        amount: o.balance,
        method: input.method,
        note: input.note,
        kind: "PAYMENT" as const,
        batchId,
        paidAt,
      })),
    });

    return { count: orders.length, amount: orders.reduce((s, o) => s + o.balance, 0) };
  });
}

/** Deletes a payment recorded by mistake. Returns the order it belonged to. */
export async function deletePayment(paymentId: string) {
  await verifySession();
  const payment = await db.payment.findUnique({
    where: { id: paymentId },
    select: { orderId: true },
  });
  if (!payment) throw new PaymentError("Không tìm thấy khoản thanh toán.");
  await db.payment.delete({ where: { id: paymentId } });
  return payment;
}
