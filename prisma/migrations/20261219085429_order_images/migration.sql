-- An order can now have several images of two kinds. Any existing single
-- image (Order.imageUrl, the design sample) is kept as a PREVIEW image.

-- CreateEnum
CREATE TYPE "OrderImageKind" AS ENUM ('NOTE', 'PREVIEW');

-- CreateTable
CREATE TABLE "OrderImage" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "kind" "OrderImageKind" NOT NULL,
    "url" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OrderImage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "OrderImage_orderId_kind_sortOrder_idx" ON "OrderImage"("orderId", "kind", "sortOrder");

-- AddForeignKey
ALTER TABLE "OrderImage" ADD CONSTRAINT "OrderImage_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Keep existing images before dropping the column.
INSERT INTO "OrderImage" ("id", "orderId", "kind", "url", "sortOrder")
SELECT gen_random_uuid()::text, "id", 'PREVIEW', "imageUrl", 0
FROM "Order"
WHERE "imageUrl" IS NOT NULL;

-- AlterTable
ALTER TABLE "Order" DROP COLUMN "imageUrl";
