import "server-only";
import { cacheLife, cacheTag, updateTag } from "next/cache";
import { del } from "@vercel/blob";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { DEFAULT_BRAND, isBrandUrl, logoSetSchema, type Brand, type LogoSet } from "@/lib/brand";
import { verifySession } from "@/server/session";

/** Its own tag: orders change often, the name and logo almost never. */
export const BRAND_TAG = "brand";

/**
 * The shop's name and logo. Public on purpose (no verifySession): the login
 * page, the app manifest and the browser tab need them before anyone signs in.
 * It holds nothing private. Plain "use cache", so it is part of each page's
 * prerendered shell and the logo shows without a loading flash.
 */
export async function getBrand(): Promise<Brand> {
  "use cache";
  cacheTag(BRAND_TAG);
  cacheLife("max");
  const row = await db.shopSettings.findUnique({ where: { id: 1 } });
  if (!row) return { ...DEFAULT_BRAND, logo: null };
  const logo = logoSetSchema.safeParse(row.logo);
  return { name: row.name, tagline: row.tagline, logo: logo.success ? logo.data : null };
}

function logoUrls(logo: unknown): string[] {
  const parsed = logoSetSchema.safeParse(logo);
  return parsed.success ? Object.values(parsed.data) : [];
}

/**
 * Saves the name and tagline and, when `logo` is given, the new logo (a set of
 * uploaded URLs) or null to go back to the default mark. Files of a replaced
 * logo are deleted afterwards, best effort.
 */
export async function updateBrand(input: {
  name: string;
  tagline: string;
  logo?: LogoSet | null;
}) {
  await verifySession();
  const before = await db.shopSettings.findUnique({ where: { id: 1 } });
  const data = {
    name: input.name,
    tagline: input.tagline,
    ...(input.logo !== undefined && { logo: input.logo ?? Prisma.DbNull }),
  };
  await db.shopSettings.upsert({
    where: { id: 1 },
    create: { id: 1, ...data, logo: input.logo ?? undefined },
    update: data,
  });
  updateTag(BRAND_TAG);

  if (input.logo !== undefined) {
    const keep = new Set(input.logo ? Object.values(input.logo) : []);
    const removed = logoUrls(before?.logo).filter((u) => !keep.has(u) && isBrandUrl(u));
    if (removed.length > 0 && process.env.BLOB_READ_WRITE_TOKEN) {
      try {
        await del(removed);
      } catch (error) {
        console.error("[brand] could not delete the old logo:", error);
      }
    }
  }
}
