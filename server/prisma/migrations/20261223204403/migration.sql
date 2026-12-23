-- AlterTable
ALTER TABLE "invoice_items" ADD COLUMN     "variantId" UUID,
ADD COLUMN     "variantOptions" JSONB,
ADD COLUMN     "variantTitle" TEXT;

-- CreateIndex
CREATE INDEX "invoice_items_variantId_idx" ON "invoice_items"("variantId");

-- AddForeignKey
ALTER TABLE "invoice_items" ADD CONSTRAINT "invoice_items_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "product_variants"("id") ON DELETE SET NULL ON UPDATE CASCADE;
