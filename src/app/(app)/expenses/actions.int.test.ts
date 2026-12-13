import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { create, form, resetDb, signboard } from "../../../../test/fixtures";
import { db } from "@/lib/db";
import { getMonthStats } from "@/server/stats";
import { setOrderStatusAction } from "../orders/actions";
import { deleteExpenseAction, saveExpenseAction } from "./actions";

beforeEach(resetDb);
afterAll(() => db.$disconnect());

const save = (fields: Record<string, string>, id: string | null = null) =>
  saveExpenseAction(id, null, form(fields));

describe("saveExpenseAction / deleteExpenseAction", () => {
  it("validates input in Vietnamese", async () => {
    expect(await save({ note: " ", amount: "100", category: "MATERIAL" })).toEqual({ error: "Nhập nội dung chi" });
    expect(await save({ note: "Bạt", amount: "0", category: "MATERIAL" })).toEqual({ error: "Số tiền phải lớn hơn 0" });
    expect(await save({ note: "Bạt", amount: "abc", category: "MATERIAL" })).toEqual({ error: "Số tiền không hợp lệ" });
    expect(await save({ note: "Bạt", amount: "100", category: "FOOD" })).toEqual({ error: "Chọn nhóm chi" });
    expect(await db.expense.count()).toBe(0);
  });

  it("creates with the server time, then edits and deletes", async () => {
    const before = Date.now();
    expect(await save({ note: "Nhập bạt", amount: "1.200.000", category: "MATERIAL" })).toEqual({ ok: true });
    const e = await db.expense.findFirstOrThrow();
    expect(e).toMatchObject({ note: "Nhập bạt", amount: 1_200_000, category: "MATERIAL" });
    expect(e.spentAt.getTime()).toBeGreaterThanOrEqual(before - 1000);

    expect(await save({ note: "Nhập bạt 3m", amount: "1.250.000", category: "MATERIAL" }, e.id)).toEqual({ ok: true });
    const edited = await db.expense.findUniqueOrThrow({ where: { id: e.id } });
    expect(edited).toMatchObject({ note: "Nhập bạt 3m", amount: 1_250_000 });
    expect(edited.spentAt).toEqual(e.spentAt);

    expect(await deleteExpenseAction(e.id)).toEqual({ ok: true });
    expect(await db.expense.count()).toBe(0);
  });
});

describe("getMonthStats", () => {
  it("groups money by Vietnam-time month and computes every breakdown", async () => {
    const sign = await create(signboard); // SIGNBOARD 2.430.000, deposit 1.000.000 (paid now)
    const other = await create({ type: "OTHER", phone: "0911222333", name: "Chị Hạnh", unitPrice: "500.000", quantity: "1" });
    const cancelled = await create({ type: "OTHER", phone: "0911222333", name: "Chị Hạnh", unitPrice: "90.000", quantity: "1" });
    await setOrderStatusAction(cancelled.id!, null, form({ to: "CANCELLED" }));

    // Pin all money to known instants around the Nov/Dec 2026 edge.
    await db.payment.updateMany({ data: { paidAt: new Date("2026-12-10T03:00:00Z") } });
    await db.order.updateMany({ data: { createdAt: new Date("2026-12-10T03:00:00Z") } });
    await db.payment.createMany({
      data: [
        // 1/12 00:30 in Vietnam → December.
        { orderId: sign.id!, amount: 400_000, method: "TRANSFER", paidAt: new Date("2026-11-30T17:30:00Z") },
        // 30/11 23:30 in Vietnam → November.
        { orderId: other.id!, amount: 200_000, method: "CASH", paidAt: new Date("2026-11-30T16:30:00Z") },
        // October.
        { orderId: other.id!, amount: 100_000, method: "CASH", paidAt: new Date("2026-10-15T05:00:00Z") },
      ],
    });
    await db.expense.createMany({
      data: [
        { note: "Bạt", amount: 300_000, category: "MATERIAL", spentAt: new Date("2026-12-05T02:00:00Z") },
        { note: "Tiền điện", amount: 150_000, category: "RENT", spentAt: new Date("2026-12-31T16:59:00Z") }, // 31/12 23:59 VN
        { note: "Cũ", amount: 50_000, category: null, spentAt: new Date("2026-12-20T02:00:00Z") }, // legacy → OTHER
        { note: "Tháng 1", amount: 999_000, category: "OTHER", spentAt: new Date("2026-12-31T17:00:00Z") }, // 1/1 VN
      ],
    });

    const s = await getMonthStats({ year: 2026, month: 12 });

    expect(s.income).toBe(1_400_000); // deposit 1.000.000 + 400.000 at 00:30 on 1/12
    expect(s.expense).toBe(500_000);
    expect(s.profit).toBe(900_000);
    expect(s.incomeByType).toEqual([{ type: "SIGNBOARD", amount: 1_400_000 }]);
    expect(s.incomeByMethod).toEqual({ CASH: 1_000_000, TRANSFER: 400_000 });
    expect(Object.fromEntries(s.expenseByCategory.map((r) => [r.category, r.amount]))).toEqual({
      MATERIAL: 300_000,
      RENT: 150_000,
      OTHER: 50_000,
    });
    // Cancelled order is not counted as a new order.
    expect(s.ordersByType.map((r) => [r.type, r.count, r.total]).sort()).toEqual([
      ["OTHER", 1, 500_000],
      ["SIGNBOARD", 1, 2_430_000],
    ]);

    expect(s.series.map((p) => [p.month.month, p.income, p.expense])).toEqual([
      [7, 0, 0],
      [8, 0, 0],
      [9, 0, 0],
      [10, 100_000, 0],
      [11, 200_000, 0],
      [12, 1_400_000, 500_000],
    ]);

    const nov = await getMonthStats({ year: 2026, month: 11 });
    expect(nov.income).toBe(200_000);
    expect(nov.series.at(-1)).toMatchObject({ income: 200_000 });

    const jan = await getMonthStats({ year: 2027, month: 1 });
    expect(jan.expense).toBe(999_000);
  });
});
