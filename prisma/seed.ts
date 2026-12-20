/**
 * Seeds price item keys and the admin login.
 *
 * Prices are seeded as 0 and never overwritten on re-run: set the shop's real
 * prices in the database (or the price page once it exists).
 * Run: pnpm db:seed
 */
import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { withVerifiedSsl } from "../src/lib/db-url";
import { PrismaClient } from "../src/generated/prisma/client";
import { PRICE_KEYS } from "../src/lib/pricing";

const db = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: withVerifiedSsl(
      process.env.DATABASE_URL_UNPOOLED ?? process.env.DIRECT_URL ?? process.env.DATABASE_URL!,
    ),
  }),
});

const priceItems = [
  { key: PRICE_KEYS.decal, label: "Decal", unit: "m²" },
  { key: PRICE_KEYS.banner, label: "Băng rôn (bạt)", unit: "m²" },
  { key: PRICE_KEYS.signBat1Face, label: "Bảng hiệu bạt 1 mặt", unit: "m²" },
  { key: PRICE_KEYS.signBat2Face, label: "Bảng hiệu bạt 2 mặt", unit: "m²" },
  { key: PRICE_KEYS.signTole1Face, label: "Bảng hiệu tole 1 mặt", unit: "m²" },
  { key: PRICE_KEYS.signTole2Face1Layer, label: "Bảng hiệu tole 2 mặt, 1 lớp", unit: "m²" },
  { key: PRICE_KEYS.signTole2Face2Layer, label: "Bảng hiệu tole 2 mặt, 2 lớp", unit: "m²" },
  { key: PRICE_KEYS.signFooter, label: "Chân bảng", unit: "bảng" },
  { key: PRICE_KEYS.signDelivery, label: "Giao hàng", unit: "lần" },
];

async function main() {
  for (const [i, item] of priceItems.entries()) {
    await db.priceItem.upsert({
      where: { key: item.key },
      update: { label: item.label, unit: item.unit, sortOrder: i },
      create: { ...item, price: 0, sortOrder: i },
    });
  }
  console.log(`Price items: ${priceItems.length}`);

  const username = process.env.SEED_ADMIN_USERNAME;
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (username && password) {
    const passwordHash = await bcrypt.hash(password, 12);
    await db.user.upsert({
      where: { username },
      update: { passwordHash },
      create: { username, name: process.env.SEED_ADMIN_NAME ?? username, passwordHash },
    });
    console.log(`Admin user: ${username}`);
  } else {
    console.log("SEED_ADMIN_USERNAME / SEED_ADMIN_PASSWORD not set: no user created.");
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
