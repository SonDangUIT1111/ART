import { db } from "@/lib/db";
import { PRICE_KEYS } from "@/lib/pricing";
import { createOrderAction } from "@/app/(app)/orders/actions";
import { RedirectSignal, session } from "./helpers";

// Test fixture prices, not the shop's real prices.
export const PRICES: Record<string, number> = {
  [PRICE_KEYS.decal]: 100_000,
  [PRICE_KEYS.banner]: 70_000,
  [PRICE_KEYS.signBat1Face]: 180_000,
  [PRICE_KEYS.signBat2Face]: 250_000,
  [PRICE_KEYS.signTole1Face]: 450_000,
  [PRICE_KEYS.signTole2Face1Layer]: 550_000,
  [PRICE_KEYS.signTole2Face2Layer]: 650_000,
  [PRICE_KEYS.signFooter]: 150_000,
  [PRICE_KEYS.signDelivery]: 100_000,
};

export function form(fields: Record<string, string | string[]>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) {
    for (const item of Array.isArray(v) ? v : [v]) fd.append(k, item);
  }
  return fd;
}

/** 3 × 0,8 m two-faced tole with footer, delivery and 860k extra = 2.430.000đ, 1.000.000đ deposit. */
export const signboard = {
  type: "SIGNBOARD",
  phone: "0903 456 789",
  name: "Anh Tuấn",
  width: "3",
  height: "0,8",
  quantity: "1",
  material: "TOLE",
  faces: "2",
  toleLayers: "1",
  hasFooter: "on",
  hasDelivery: "on",
  extraCost: "860.000",
  deposit: "1.000.000",
};

/** Runs the create action and returns the new order id from the redirect. */
export async function create(fields: Record<string, string>) {
  try {
    const state = await createOrderAction(null, form(fields));
    return { state, id: null };
  } catch (e) {
    if (e instanceof RedirectSignal) return { state: null, id: e.url.replace("/orders/", "") };
    throw e;
  }
}

/** Empties every table, restores the fixture prices and signs the test user in. */
export async function resetDb() {
  session.user = { id: "test-user", name: "Test" };
  await db.$executeRawUnsafe(
    'TRUNCATE "ShopSettings", "OrderImage", "Payment", "Order", "Customer", "OrderCounter", "PriceItem", "Expense" CASCADE',
  );
  await db.priceItem.createMany({
    data: Object.entries(PRICES).map(([key, price], i) => ({ key, price, label: key, unit: "m²", sortOrder: i })),
  });
}
