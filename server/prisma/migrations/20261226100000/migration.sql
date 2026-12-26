-- CreateEnum
CREATE TYPE "StoreKeyEnvironment" AS ENUM ('DEVELOPMENT', 'PRODUCTION');

-- AlterEnum
ALTER TYPE "UserRole" ADD VALUE 'WORKER';

-- CreateTable
CREATE TABLE "store_keys" (
    "id" UUID NOT NULL,
    "storeId" UUID NOT NULL,
    "environment" "StoreKeyEnvironment" NOT NULL,
    "key" TEXT NOT NULL,
    "rotationAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "store_keys_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "store_keys_key_key" ON "store_keys"("key");

-- CreateIndex
CREATE UNIQUE INDEX "store_keys_storeId_environment_key" ON "store_keys"("storeId", "environment");

-- AddForeignKey
ALTER TABLE "store_keys" ADD CONSTRAINT "store_keys_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "stores"("id") ON DELETE CASCADE ON UPDATE CASCADE;
