-- CreateEnum
CREATE TYPE "WebBuilderMessageRole" AS ENUM ('USER', 'AGENT');

-- CreateEnum
CREATE TYPE "WebBuilderJobType" AS ENUM ('WEB_BUILDER_STORE_INIT', 'WEB_BUILDER_STORE_DEVELOP');

-- CreateEnum
CREATE TYPE "WebBuilderMessageStatus" AS ENUM ('PENDING', 'RUNNING', 'WAITING_FOR_ANSWER', 'COMPLETED', 'FAILED');

-- AlterTable
ALTER TABLE "stores" ADD COLUMN     "isWebStoreInitialized" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "web_stores" (
    "id" UUID NOT NULL,
    "storeId" UUID NOT NULL,
    "isDeployed" BOOLEAN NOT NULL DEFAULT false,
    "deployedVersion" INTEGER,
    "versionCount" INTEGER NOT NULL DEFAULT 0,
    "initializedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "web_stores_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "web_builder_sessions" (
    "id" UUID NOT NULL,
    "storeId" UUID NOT NULL,
    "activeJobId" UUID,
    "contextLength" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "web_builder_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "web_builder_messages" (
    "id" UUID NOT NULL,
    "sessionId" UUID NOT NULL,
    "role" "WebBuilderMessageRole" NOT NULL,
    "content" TEXT NOT NULL DEFAULT '',
    "status" "WebBuilderMessageStatus" NOT NULL DEFAULT 'COMPLETED',
    "jobId" UUID,
    "jobType" "WebBuilderJobType",
    "stage" TEXT,
    "tasks" JSONB NOT NULL DEFAULT '[]',
    "error" TEXT,
    "lastEventAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "inputTokens" INTEGER NOT NULL DEFAULT 0,
    "outputTokens" INTEGER NOT NULL DEFAULT 0,
    "totalTokens" INTEGER NOT NULL DEFAULT 0,
    "questionnaireId" TEXT,
    "questions" JSONB,
    "questionsExpiresAt" TIMESTAMP(3),
    "answers" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "web_builder_messages_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "web_stores_storeId_key" ON "web_stores"("storeId");

-- CreateIndex
CREATE UNIQUE INDEX "web_builder_sessions_storeId_key" ON "web_builder_sessions"("storeId");

-- CreateIndex
CREATE UNIQUE INDEX "web_builder_sessions_activeJobId_key" ON "web_builder_sessions"("activeJobId");

-- CreateIndex
CREATE UNIQUE INDEX "web_builder_messages_jobId_key" ON "web_builder_messages"("jobId");

-- CreateIndex
CREATE INDEX "web_builder_messages_sessionId_createdAt_idx" ON "web_builder_messages"("sessionId", "createdAt");

-- AddForeignKey
ALTER TABLE "web_stores" ADD CONSTRAINT "web_stores_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "stores"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "web_builder_sessions" ADD CONSTRAINT "web_builder_sessions_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "stores"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "web_builder_messages" ADD CONSTRAINT "web_builder_messages_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "web_builder_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
