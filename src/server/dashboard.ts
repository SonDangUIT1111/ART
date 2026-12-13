import "server-only";
import { db } from "@/lib/db";
import { orderBalance } from "@/lib/pricing";
import { monthRange } from "@/lib/month";
import { currentMonth } from "./clock";
import { getDebtSummary } from "./customers";
import { verifySession } from "./session";

export async function getHomeData() {
  await verifySession();
  const { start, end } = monthRange(await currentMonth());

  const [inProgress, done, upcoming, missingPrices, debt, income, expense] = await Promise.all([
    db.order.count({ where: { status: "IN_PROGRESS" } }),
    db.order.count({ where: { status: "DONE" } }),
    db.order.findMany({
      where: { status: { in: ["IN_PROGRESS", "DONE"] } },
      include: { customer: true, payments: { select: { amount: true } } },
      orderBy: [{ dueDate: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }],
      take: 5,
    }),
    db.priceItem.count({ where: { price: 0 } }),
    getDebtSummary(),
    db.payment.aggregate({ where: { paidAt: { gte: start, lt: end } }, _sum: { amount: true } }),
    db.expense.aggregate({ where: { spentAt: { gte: start, lt: end } }, _sum: { amount: true } }),
  ]);

  return {
    inProgress,
    done,
    missingPrices,
    debt,
    monthIncome: income._sum.amount ?? 0,
    monthProfit: (income._sum.amount ?? 0) - (expense._sum.amount ?? 0),
    upcoming: upcoming.map((o) => ({ ...o, balance: orderBalance(o) })),
  };
}
