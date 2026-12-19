import "server-only";
import { db } from "@/lib/db";
import { orderBalance } from "@/lib/pricing";
import { formatMonthParam, monthRange, shiftMonth } from "@/lib/month";
import { currentMonth } from "./clock";
import { getDebtSummary } from "./customers";
import { verifySession } from "./session";

export async function getHomeData() {
  await verifySession();
  const month = await currentMonth();
  const { start, end } = monthRange(month);
  const seriesStart = monthRange(shiftMonth(month, -5)).start;

  const [inProgress, done, upcoming, missingPrices, debt, income, expense, deliveredUnpaid, incomeSeries] =
    await Promise.all([
      db.order.count({ where: { status: "IN_PROGRESS" } }),
      db.order.count({ where: { status: "DONE" } }),
      db.order.findMany({
        where: { status: { in: ["IN_PROGRESS", "DONE"] } },
        include: { customer: true, payments: { select: { amount: true } } },
        orderBy: [{ dueDate: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }],
        take: 6,
      }),
      db.priceItem.count({ where: { price: 0 } }),
      getDebtSummary(),
      db.payment.aggregate({ where: { paidAt: { gte: start, lt: end } }, _sum: { amount: true } }),
      db.expense.aggregate({ where: { spentAt: { gte: start, lt: end } }, _sum: { amount: true } }),
      db.$queryRaw<{ n: bigint }[]>`
        SELECT COUNT(*)::bigint AS n FROM "Order" o
        WHERE o.status = 'DELIVERED'
          AND o.total > COALESCE((SELECT SUM(p.amount) FROM "Payment" p WHERE p."orderId" = o.id), 0)`,
      db.$queryRaw<{ m: string; amount: bigint }[]>`
        SELECT to_char(("paidAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM') AS m,
               SUM(amount)::bigint AS amount
        FROM "Payment" WHERE "paidAt" >= ${seriesStart} AND "paidAt" < ${end}
        GROUP BY m`,
    ]);

  const monthIncome = income._sum.amount ?? 0;
  const monthExpense = expense._sum.amount ?? 0;
  const inc = new Map(incomeSeries.map((r) => [r.m, Number(r.amount)]));

  return {
    month,
    inProgress,
    done,
    deliveredUnpaid: Number(deliveredUnpaid[0]?.n ?? 0),
    missingPrices,
    debt,
    monthIncome,
    monthExpense,
    monthProfit: monthIncome - monthExpense,
    /** Income for the last 6 months, oldest first; the last one is this month. */
    incomeTrend: Array.from({ length: 6 }, (_, i) => inc.get(formatMonthParam(shiftMonth(month, i - 5))) ?? 0),
    upcoming: upcoming.map((o) => ({ ...o, balance: orderBalance(o) })),
  };
}
