"use server";

import { updateTag } from "next/cache";
import { SHOP_TAG } from "@/server/cache";
import { listPriceItems, updatePrices } from "@/server/prices";

export type SavePricesState = { ok?: boolean; error?: string } | null;

export async function savePricesAction(
  _prev: SavePricesState,
  formData: FormData,
): Promise<SavePricesState> {
  const items = await listPriceItems();
  const prices: Record<string, number> = {};

  for (const item of items) {
    const raw = formData.get(`price:${item.key}`);
    if (typeof raw !== "string") continue;
    const value = Number(raw.replace(/[.\s,đ]/g, ""));
    if (!Number.isInteger(value) || value < 0) {
      return { error: `Giá của "${item.label}" không hợp lệ.` };
    }
    prices[item.key] = value;
  }

  await updatePrices(prices);
  updateTag(SHOP_TAG);
  return { ok: true };
}
