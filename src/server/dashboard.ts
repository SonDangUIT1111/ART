import "server-only";
import { db } from "@/lib/db";
import { orderBalance } from "@/lib/pricing";
import { getDebtSummary } from "./customers";
import { verifySession } from "./session";

export async function getHomeData() {
  await verifySession();

  const [inProgress, done, upcoming, missingPrices, debt] = await Promise.all([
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
  ]);

  return {
    inProgress,
    done,
    missingPrices,
    debt,
    upcoming: upcoming.map((o) => ({ ...o, balance: orderBalance(o) })),
  };
}
