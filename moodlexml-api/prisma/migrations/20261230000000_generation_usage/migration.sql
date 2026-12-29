CREATE TABLE "GenerationUsage" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),
    "outcome" TEXT NOT NULL,
    "errorCode" TEXT,
    "model" TEXT NOT NULL,
    CONSTRAINT "GenerationUsage_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "GenerationUsage_outcome_check" CHECK ("outcome" IN ('STARTED', 'SUCCEEDED', 'FAILED'))
);
CREATE INDEX "GenerationUsage_userId_createdAt_idx" ON "GenerationUsage"("userId", "createdAt");
ALTER TABLE "GenerationUsage" ADD CONSTRAINT "GenerationUsage_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
