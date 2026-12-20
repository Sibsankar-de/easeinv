-- AlterTable
ALTER TABLE "store_settings" ADD COLUMN     "enableExternalCustomerAuth" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX "customers_storeId_email_idx" ON "customers"("storeId", "email");
