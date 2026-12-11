-- CreateEnum
CREATE TYPE "InvoicePaymentMethod" AS ENUM ('CASH', 'UPI', 'CARD', 'BANK', 'CREDIT', 'OTHER');

-- AlterTable
ALTER TABLE "invoices" ADD COLUMN     "paymentMethod" "InvoicePaymentMethod",
ADD COLUMN     "paymentNote" TEXT,
ADD COLUMN     "paymentReference" TEXT;

-- AlterTable
ALTER TABLE "store_settings" ADD COLUMN     "defaultPaymentMethod" "InvoicePaymentMethod" NOT NULL DEFAULT 'CASH',
ADD COLUMN     "enableFastBilling" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX "invoices_storeId_paymentMethod_idx" ON "invoices"("storeId", "paymentMethod");
