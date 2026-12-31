-- AlterEnum
ALTER TYPE "WebBuilderJobType" RENAME TO "JobType";
ALTER TYPE "WebBuilderMessageStatus" RENAME TO "JobStatus";
ALTER TYPE "JobStatus" RENAME VALUE 'WAITING_FOR_ANSWER' TO 'WAITING';

-- CreateTable
CREATE TABLE "jobs" (
    "id" UUID NOT NULL,
    "storeId" UUID NOT NULL,
    "type" "JobType" NOT NULL,
    "status" "JobStatus" NOT NULL DEFAULT 'PENDING',
    "payload" JSONB NOT NULL,
    "result" JSONB,
    "error" JSONB,
    "stage" TEXT,
    "retryCount" INTEGER NOT NULL DEFAULT 0,
    "maxRetries" INTEGER NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "lastEventAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "web_builder_questionnaires" (
    "id" TEXT NOT NULL,
    "jobId" UUID NOT NULL,
    "questions" JSONB NOT NULL,
    "answers" JSONB,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "web_builder_questionnaires_pkey" PRIMARY KEY ("id")
);

-- Move the jobs out of their agent messages. The prompt is the user message before it.
INSERT INTO "jobs" (
    "id", "storeId", "type", "status", "payload", "result", "error", "stage",
    "maxRetries", "expiresAt", "lastEventAt", "createdAt", "updatedAt"
)
SELECT
    m."jobId", s."storeId", m."jobType", m."status",
    jsonb_build_object('prompt', COALESCE((
        SELECT u."content" FROM "web_builder_messages" u
        WHERE u."sessionId" = m."sessionId" AND u."role" = 'USER' AND u."createdAt" <= m."createdAt"
        ORDER BY u."createdAt" DESC LIMIT 1
    ), '')),
    CASE WHEN m."status" = 'COMPLETED' THEN jsonb_build_object(
        'message', m."content", 'tasks', m."tasks", 'inputTokens', m."inputTokens",
        'outputTokens', m."outputTokens", 'totalTokens', m."totalTokens"
    ) END,
    CASE WHEN m."error" IS NOT NULL THEN jsonb_build_object(
        'code', 'WORKER_FAILED', 'message', m."error"
    ) END,
    m."stage",
    3, m."createdAt" + INTERVAL '24 hours', m."lastEventAt", m."createdAt", m."updatedAt"
FROM "web_builder_messages" m
JOIN "web_builder_sessions" s ON s."id" = m."sessionId"
WHERE m."jobId" IS NOT NULL;

INSERT INTO "web_builder_questionnaires" (
    "id", "jobId", "questions", "answers", "expiresAt", "createdAt", "updatedAt"
)
SELECT
    "questionnaireId", "jobId", "questions", "answers", "questionsExpiresAt", "createdAt", "updatedAt"
FROM "web_builder_messages"
WHERE "jobId" IS NOT NULL AND "questionnaireId" IS NOT NULL
    AND "questions" IS NOT NULL AND "questionsExpiresAt" IS NOT NULL;

-- AlterTable
ALTER TABLE "web_builder_messages" DROP COLUMN "answers",
DROP COLUMN "error",
DROP COLUMN "jobType",
DROP COLUMN "lastEventAt",
DROP COLUMN "questionnaireId",
DROP COLUMN "questions",
DROP COLUMN "questionsExpiresAt",
DROP COLUMN "stage",
DROP COLUMN "status";

-- CreateIndex
CREATE INDEX "jobs_storeId_createdAt_idx" ON "jobs"("storeId", "createdAt");

-- CreateIndex
CREATE INDEX "jobs_type_status_idx" ON "jobs"("type", "status");

-- CreateIndex
CREATE UNIQUE INDEX "web_builder_questionnaires_jobId_key" ON "web_builder_questionnaires"("jobId");

-- AddForeignKey
ALTER TABLE "jobs" ADD CONSTRAINT "jobs_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "stores"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
UPDATE "web_builder_sessions" SET "activeJobId" = NULL
WHERE "activeJobId" IS NOT NULL AND "activeJobId" NOT IN (SELECT "id" FROM "jobs");
ALTER TABLE "web_builder_sessions" ADD CONSTRAINT "web_builder_sessions_activeJobId_fkey" FOREIGN KEY ("activeJobId") REFERENCES "jobs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "web_builder_messages" ADD CONSTRAINT "web_builder_messages_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "jobs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "web_builder_questionnaires" ADD CONSTRAINT "web_builder_questionnaires_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "jobs"("id") ON DELETE CASCADE ON UPDATE CASCADE;
