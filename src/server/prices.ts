import "server-only";
import { db } from "@/lib/db";
import { verifySession } from "./session";

export async function listPriceItems() {
  await verifySession();
  return db.priceItem.findMany({ orderBy: { sortOrder: "asc" } });
}

/** Updates prices by key. Existing orders keep their own unitPrice snapshot. */
export async function updatePrices(prices: Record<string, number>) {
  await verifySession();
  await db.$transaction(
    Object.entries(prices).map(([key, price]) =>
      db.priceItem.update({ where: { key }, data: { price } }),
    ),
  );
}
