import "server-only";
import { db } from "@/lib/db";
import { toCategory, type ExpenseCategory } from "@/lib/expenses";
import { formatMonthParam, monthRange, shiftMonth, type Month } from "@/lib/month";
import type { OrderType } from "@/lib/pricing";
import { readDebtSummary } from "./customers";
import { verifySession } from "./session";
import { shopCache } from "./cache";

/**
 * Cash-basis stats for one Vietnam-time month:
 * income = payments received (deposits included) by paidAt,
 * expenses = Expense rows by spentAt. Nothing is stored; all is computed.
 */
export async function getMonthStats(month: Month, seriesLength = 6) {
  await verifySession();
  return readMonthStats(month, seriesLength);
}

async function readMonthStats(month: Month, seriesLength = 6) {
  "use cache: remote";
  shopCache();
  const { start, end } = monthRange(month);
  const seriesStart = monthRange(shiftMonth(month, -(seriesLength - 1))).start;

  const [income, expense, incomeByType, incomeByMethod, expenseByCategory, ordersByType, incomeSeries, expenseSeries, debt] =
    await Promise.all([
      db.payment.aggregate({ where: { paidAt: { gte: start, lt: end } }, _sum: { amount: true } }),
      db.expense.aggregate({ where: { spentAt: { gte: start, lt: end } }, _sum: { amount: true } }),
      db.$queryRaw<{ type: OrderType; amount: bigint }[]>`
        SELECT o.type::text AS type, SUM(p.amount)::bigint AS amount
        FROM "Payment" p JOIN "Order" o ON o.id = p."orderId"
        WHERE p."paidAt" >= ${start} AND p."paidAt" < ${end}
        GROUP BY o.type`,
      db.payment.groupBy({
        by: ["method"],
        where: { paidAt: { gte: start, lt: end } },
        _sum: { amount: true },
      }),
      db.expense.groupBy({
        by: ["category"],
        where: { spentAt: { gte: start, lt: end } },
        _sum: { amount: true },
      }),
      db.order.groupBy({
        by: ["type"],
        where: { createdAt: { gte: start, lt: end }, status: { not: "CANCELLED" } },
        _count: true,
        _sum: { total: true },
      }),
      db.$queryRaw<{ m: string; amount: bigint }[]>`
        SELECT to_char(("paidAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM') AS m,
               SUM(amount)::bigint AS amount
        FROM "Payment" WHERE "paidAt" >= ${seriesStart} AND "paidAt" < ${end}
        GROUP BY m`,
      db.$queryRaw<{ m: string; amount: bigint }[]>`
        SELECT to_char(("spentAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM') AS m,
               SUM(amount)::bigint AS amount
        FROM "Expense" WHERE "spentAt" >= ${seriesStart} AND "spentAt" < ${end}
        GROUP BY m`,
      readDebtSummary(),
    ]);

  const incomeTotal = income._sum.amount ?? 0;
  const expenseTotal = expense._sum.amount ?? 0;

  const byMonth = (rows: { m: string; amount: bigint }[]) =>
    new Map(rows.map((r) => [r.m, Number(r.amount)]));
  const inc = byMonth(incomeSeries);
  const exp = byMonth(expenseSeries);
  const series = Array.from({ length: seriesLength }, (_, i) => {
    const m = shiftMonth(month, i - (seriesLength - 1));
    const key = formatMonthParam(m);
    return { month: m, income: inc.get(key) ?? 0, expense: exp.get(key) ?? 0 };
  });

  const categories = new Map<ExpenseCategory, number>();
  for (const row of expenseByCategory) {
    const c = toCategory(row.category);
    categories.set(c, (categories.get(c) ?? 0) + (row._sum.amount ?? 0));
  }

  return {
    income: incomeTotal,
    expense: expenseTotal,
    profit: incomeTotal - expenseTotal,
    debt,
    incomeByType: incomeByType.map((r) => ({ type: r.type, amount: Number(r.amount) })),
    incomeByMethod: Object.fromEntries(
      incomeByMethod.map((r) => [r.method, r._sum.amount ?? 0]),
    ) as Partial<Record<"CASH" | "TRANSFER", number>>,
    expenseByCategory: [...categories].map(([category, amount]) => ({ category, amount })),
    ordersByType: ordersByType.map((r) => ({
      type: r.type as OrderType,
      count: r._count,
      total: r._sum.total ?? 0,
    })),
    series,
  };
}

export type MonthStats = Awaited<ReturnType<typeof getMonthStats>>;
