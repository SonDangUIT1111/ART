import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { RedirectSignal, session } from "../../../../test/helpers";
import { create, form, resetDb, signboard } from "../../../../test/fixtures";
import { db } from "@/lib/db";
import { getDebtSummary, listCustomers } from "@/server/customers";
import { recordPayment } from "@/server/payments";
import {
  deletePaymentAction,
  recordPaymentAction,
  setOrderStatusAction,
} from "../orders/actions";
import { payOrdersAction, updateCustomerAction } from "./actions";

beforeEach(resetDb);
afterAll(() => db.$disconnect());

const other = { type: "OTHER", phone: "0903456789", name: "Anh Tuấn", unitPrice: "500.000", quantity: "1" };

async function paidOf(orderId: string) {
  const r = await db.payment.aggregate({ where: { orderId }, _sum: { amount: true } });
  return r._sum.amount ?? 0;
}

const pay = (orderId: string, amount: string, method = "CASH") =>
  recordPaymentAction(orderId, null, form({ amount, method }));

describe("recordPaymentAction", () => {
  it("records partial then full payments with the server time", async () => {
    const { id } = await create(signboard); // total 2.430.000, deposit 1.000.000
    const before = Date.now();

    expect(await pay(id!, "430.000")).toEqual({ ok: true });
    expect(await pay(id!, "1000000", "TRANSFER")).toEqual({ ok: true });

    expect(await paidOf(id!)).toBe(2_430_000);
    const last = await db.payment.findFirstOrThrow({ where: { orderId: id!, method: "TRANSFER" } });
    expect(last.kind).toBe("PAYMENT");
    expect(last.batchId).toBeNull();
    expect(last.paidAt.getTime()).toBeGreaterThanOrEqual(before - 1000);
  });

  it("rejects overpaying, zero, bad method, and paying a settled order", async () => {
    const { id } = await create(signboard);
    expect(await pay(id!, "1.430.001")).toEqual({ error: "Số tiền lớn hơn số còn nợ của đơn." });
    expect(await pay(id!, "0")).toEqual({ error: "Nhập số tiền hợp lệ." });
    expect(await pay(id!, "abc")).toEqual({ error: "Nhập số tiền hợp lệ." });
    expect(await pay(id!, "1000", "CARD")).toEqual({ error: "Chọn hình thức trả" });

    await pay(id!, "1.430.000");
    expect(await pay(id!, "1")).toEqual({ error: "Đơn này đã trả đủ." });
    expect(await paidOf(id!)).toBe(2_430_000);
  });

  it("rejects payments on cancelled orders", async () => {
    const { id } = await create(other);
    await setOrderStatusAction(id!, null, form({ to: "CANCELLED" }));
    expect(await pay(id!, "1000")).toEqual({ error: "Đơn đã huỷ, không ghi nhận thanh toán." });
  });

  it("never overpays when another payment is in flight for the same order", async () => {
    const { id } = await create(other); // 500.000, no deposit
    const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

    // Payment A: locks the order, waits, then pays in full.
    const a = db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Order" WHERE id = ${id} FOR UPDATE`;
      await sleep(300);
      await tx.payment.create({ data: { orderId: id!, amount: 500_000, method: "CASH" } });
    });
    await sleep(50);
    // Payment B arrives while A is still open: it must wait for A, then see the order paid.
    const b = recordPayment(id!, { amount: 500_000, method: "CASH" });

    const [ra, rb] = await Promise.allSettled([a, b]);
    expect(ra.status).toBe("fulfilled");
    expect(rb.status).toBe("rejected");
    expect((rb as PromiseRejectedResult).reason.message).toBe("Đơn này đã trả đủ.");
    expect(await paidOf(id!)).toBe(500_000);
  });
});

describe("deletePaymentAction", () => {
  it("removes a mistaken payment and the debt comes back", async () => {
    const { id } = await create(other);
    await pay(id!, "200.000");
    const p = await db.payment.findFirstOrThrow({ where: { orderId: id! } });

    expect(await deletePaymentAction(p.id)).toEqual({ ok: true });
    expect(await paidOf(id!)).toBe(0);
    expect(await deletePaymentAction(p.id)).toEqual({ error: "Không tìm thấy khoản thanh toán." });
  });
});

describe("payOrdersAction (bulk)", () => {
  it("pays every ticked order in full with one shared batch id", async () => {
    const a = await create(signboard); // owes 1.430.000
    const b = await create(other); // owes 500.000
    const c = await create({ ...other, unitPrice: "70.000" }); // not ticked
    const customerId = (await db.order.findUniqueOrThrow({ where: { id: a.id! } })).customerId;

    const res = await payOrdersAction(customerId, null, form({ orderId: [a.id!, b.id!], method: "TRANSFER" }));
    expect(res).toEqual({ ok: { count: 2, amount: 1_930_000 } });

    const rows = await db.payment.findMany({ where: { kind: "PAYMENT" } });
    expect(rows).toHaveLength(2);
    expect(rows[0].batchId).toBeTruthy();
    expect(rows[0].batchId).toBe(rows[1].batchId);
    expect(rows.every((r) => r.method === "TRANSFER")).toBe(true);
    expect(await paidOf(c.id!)).toBe(0);
  });

  it("does not use a batch id for a single order", async () => {
    const a = await create(other);
    const customerId = (await db.order.findUniqueOrThrow({ where: { id: a.id! } })).customerId;
    await payOrdersAction(customerId, null, form({ orderId: a.id!, method: "CASH" }));
    expect((await db.payment.findFirstOrThrow()).batchId).toBeNull();
  });

  it("writes nothing if any ticked order is invalid", async () => {
    const a = await create(signboard);
    const stranger = await create({ ...other, phone: "0988000111", name: "Người khác" });
    const cancelled = await create(other);
    await setOrderStatusAction(cancelled.id!, null, form({ to: "CANCELLED" }));
    const customerId = (await db.order.findUniqueOrThrow({ where: { id: a.id! } })).customerId;
    const before = await db.payment.count();

    const strangerRes = await payOrdersAction(customerId, null, form({ orderId: [a.id!, stranger.id!], method: "CASH" }));
    expect(strangerRes?.error).toMatch(/không thuộc khách này/);

    const cancelledRes = await payOrdersAction(customerId, null, form({ orderId: [a.id!, cancelled.id!], method: "CASH" }));
    expect(cancelledRes?.error).toMatch(/đã huỷ/);

    expect(await payOrdersAction(customerId, null, form({ method: "CASH" }))).toEqual({
      error: "Chọn ít nhất một đơn.",
    });
    expect(await db.payment.count()).toBe(before);
  });

  it("rejects orders that are already paid", async () => {
    const a = await create(other);
    await pay(a.id!, "500.000");
    const customerId = (await db.order.findUniqueOrThrow({ where: { id: a.id! } })).customerId;
    const res = await payOrdersAction(customerId, null, form({ orderId: a.id!, method: "CASH" }));
    expect(res?.error).toMatch(/đã trả đủ/);
  });

  it("redirects to login and writes nothing when signed out", async () => {
    const a = await create(other);
    const customerId = (await db.order.findUniqueOrThrow({ where: { id: a.id! } })).customerId;
    session.user = null;
    await expect(
      payOrdersAction(customerId, null, form({ orderId: a.id!, method: "CASH" })),
    ).rejects.toBeInstanceOf(RedirectSignal);
    expect(await db.payment.count()).toBe(0);
  });
});

describe("customers and debt", () => {
  it("lists customers by debt and sums debt without cancelled orders", async () => {
    await create(signboard); // Tuấn owes 1.430.000
    const hanh = await create({ ...other, phone: "0911222333", name: "Chị Hạnh" }); // owes 500.000
    const paid = await create({ ...other, phone: "0977000000", name: "Cô Lan" });
    await pay(paid.id!, "500.000");
    const cancelled = await create({ ...other, phone: "0966000000", name: "Chú Ba" });
    await setOrderStatusAction(cancelled.id!, null, form({ to: "CANCELLED" }));

    const all = await listCustomers({});
    expect(all.map((c) => [c.name, c.debt])).toEqual([
      ["Anh Tuấn", 1_430_000],
      ["Chị Hạnh", 500_000],
      ["Chú Ba", 0],
      ["Cô Lan", 0],
    ]);
    expect(all.find((c) => c.name === "Chú Ba")?.orderCount).toBe(0);

    expect((await listCustomers({ debtOnly: true })).map((c) => c.name)).toEqual(["Anh Tuấn", "Chị Hạnh"]);
    expect((await listCustomers({ q: "hạnh" })).map((c) => c.name)).toEqual(["Chị Hạnh"]);
    expect((await listCustomers({ q: "222 333" })).map((c) => c.name)).toEqual(["Chị Hạnh"]);

    expect(await getDebtSummary()).toEqual({ debt: 1_930_000, debtors: 2 });

    await pay(hanh.id!, "500.000");
    expect(await getDebtSummary()).toEqual({ debt: 1_430_000, debtors: 1 });
  });

  it("updates name and note, and requires a name", async () => {
    const a = await create(other);
    const customerId = (await db.order.findUniqueOrThrow({ where: { id: a.id! } })).customerId;

    expect(await updateCustomerAction(customerId, null, form({ name: "  " }))).toEqual({
      error: "Nhập tên khách",
    });
    expect(await updateCustomerAction(customerId, null, form({ name: "Anh Tuấn Phát", note: "Gần chợ" }))).toEqual({
      ok: true,
    });
    const c = await db.customer.findUniqueOrThrow({ where: { id: customerId } });
    expect(c).toMatchObject({ name: "Anh Tuấn Phát", note: "Gần chợ", phone: "0903456789" });
  });
});
