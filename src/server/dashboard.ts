import "server-only";
import { db } from "@/lib/db";
import { verifySession } from "./session";

export async function getHomeData() {
  await verifySession();
  const [inProgress, priceItems] = await Promise.all([
    db.order.count({ where: { status: "IN_PROGRESS" } }),
    db.priceItem.findMany({ orderBy: { sortOrder: "asc" } }),
  ]);
  return { inProgress, priceItems };
}
