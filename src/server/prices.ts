import "server-only";
import { db } from "@/lib/db";
import { verifySession } from "./session";
import { shopCache } from "./cache";

export async function listPriceItems() {
  await verifySession();
  return readPriceItems();
}

async function readPriceItems() {
  "use cache: remote";
  shopCache();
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
