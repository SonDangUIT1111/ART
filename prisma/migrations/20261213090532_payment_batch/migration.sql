-- AlterTable
ALTER TABLE "Payment" ADD COLUMN     "batchId" TEXT;

-- CreateIndex
CREATE INDEX "Payment_batchId_idx" ON "Payment"("batchId");
