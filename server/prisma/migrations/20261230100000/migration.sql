-- CreateEnum
CREATE TYPE "WebStorePreviewStatus" AS ENUM ('STOPPED', 'STARTING', 'RUNNING', 'FAILED');

-- AlterTable
ALTER TABLE "web_stores" ADD COLUMN     "previewJobId" UUID,
ADD COLUMN     "previewStatus" "WebStorePreviewStatus" NOT NULL DEFAULT 'STOPPED',
ADD COLUMN     "previewUrl" TEXT,
ADD COLUMN     "storeKey" TEXT NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "web_stores_storeKey_key" ON "web_stores"("storeKey");

-- CreateIndex
CREATE UNIQUE INDEX "web_stores_previewJobId_key" ON "web_stores"("previewJobId");
