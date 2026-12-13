-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "delivery" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "footer" INTEGER NOT NULL DEFAULT 0;

-- Backfill: footer + delivery were only kept inside subtotal. Recover them as
-- subtotal − extraCost − base, using the same rounding as lib/pricing.
-- When an order had both, the footer takes the current footer price.
WITH s AS (
  SELECT o.id,
         (o.options->>'hasFooter')::boolean   AS has_footer,
         (o.options->>'hasDelivery')::boolean AS has_delivery,
         GREATEST(0, o.subtotal - o."extraCost"
           - ROUND(o."widthCm"::numeric * o."heightCm" * o."unitPrice" * o.quantity / 10000)::int) AS surcharges
  FROM "Order" o
  WHERE o.type = 'SIGNBOARD' AND o."widthCm" IS NOT NULL AND o."heightCm" IS NOT NULL
), f AS (
  SELECT s.*,
         CASE
           WHEN s.has_footer AND s.has_delivery THEN LEAST(s.surcharges, COALESCE(
             (SELECT price FROM "PriceItem" WHERE key = 'sign_footer'), 0))
           WHEN s.has_footer THEN s.surcharges
           ELSE 0
         END AS footer
  FROM s
)
UPDATE "Order" o
SET "footer" = f.footer,
    "delivery" = CASE WHEN f.has_delivery THEN f.surcharges - f.footer ELSE 0 END
FROM f
WHERE o.id = f.id;
