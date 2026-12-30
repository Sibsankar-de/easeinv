-- AlterTable
ALTER TABLE "store_settings" ADD COLUMN     "autoAnswerQuestions" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "onlineStoreContact" JSONB NOT NULL DEFAULT '{}',
ADD COLUMN     "onlineStoreFaviconUrl" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "onlineStoreSeo" JSONB NOT NULL DEFAULT '{}';
