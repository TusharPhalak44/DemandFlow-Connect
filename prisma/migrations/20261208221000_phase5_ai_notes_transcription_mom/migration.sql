-- CreateEnum
CREATE TYPE "MomTemplateType" AS ENUM ('DISCOVERY', 'DEMO', 'EXECUTIVE', 'CUSTOM');

-- CreateEnum
CREATE TYPE "AiJobType" AS ENUM ('TRANSCRIBE_AND_SUMMARIZE');

-- CreateEnum
CREATE TYPE "AiJobStatus" AS ENUM ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED');

-- AlterTable
ALTER TABLE "Booking" ADD COLUMN     "aiConsentGranted" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "aiConsentGrantedAt" TIMESTAMP(3),
ADD COLUMN     "aiConsentGrantedByUserId" UUID;

-- AlterTable
ALTER TABLE "Campaign" ADD COLUMN     "momTemplateConfig" JSONB,
ADD COLUMN     "momTemplateType" "MomTemplateType" NOT NULL DEFAULT 'DISCOVERY';

-- AlterTable
ALTER TABLE "Organization" ADD COLUMN     "dataRetentionDays" INTEGER NOT NULL DEFAULT 90,
ADD COLUMN     "piiRedactionEnabled" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "AiProcessingJob" (
    "id" UUID NOT NULL,
    "orgId" UUID NOT NULL,
    "bookingId" UUID NOT NULL,
    "recordingId" UUID NOT NULL,
    "jobType" "AiJobType" NOT NULL DEFAULT 'TRANSCRIBE_AND_SUMMARIZE',
    "status" "AiJobStatus" NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "maxAttempts" INTEGER NOT NULL DEFAULT 3,
    "nextRunAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lockedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "lastError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AiProcessingJob_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MeetingTranscript" (
    "id" UUID NOT NULL,
    "orgId" UUID NOT NULL,
    "bookingId" UUID NOT NULL,
    "recordingId" UUID,
    "language" TEXT NOT NULL DEFAULT 'en-IN',
    "provider" TEXT NOT NULL DEFAULT 'deepgram',
    "piiRedacted" BOOLEAN NOT NULL DEFAULT false,
    "speakerMap" JSONB NOT NULL DEFAULT '{}',
    "segments" JSONB NOT NULL DEFAULT '[]',
    "fullText" TEXT NOT NULL,
    "durationSec" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MeetingTranscript_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MeetingMom" (
    "id" UUID NOT NULL,
    "orgId" UUID NOT NULL,
    "bookingId" UUID NOT NULL,
    "provider" TEXT NOT NULL DEFAULT 'gemini',
    "model" TEXT NOT NULL DEFAULT 'gemini-2.5-flash',
    "templateUsed" TEXT NOT NULL DEFAULT 'DISCOVERY',
    "summary" TEXT NOT NULL,
    "keyPoints" JSONB NOT NULL DEFAULT '[]',
    "decisions" JSONB NOT NULL DEFAULT '[]',
    "objections" JSONB NOT NULL DEFAULT '[]',
    "nextSteps" JSONB NOT NULL DEFAULT '[]',
    "salesSignals" JSONB NOT NULL DEFAULT '{}',
    "approvedAt" TIMESTAMP(3),
    "approvedByUserId" UUID,
    "emailedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MeetingMom_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BookingActionItem" (
    "id" UUID NOT NULL,
    "orgId" UUID NOT NULL,
    "bookingId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "ownerName" TEXT NOT NULL,
    "dueDate" TIMESTAMP(3),
    "completed" BOOLEAN NOT NULL DEFAULT false,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BookingActionItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AiUsageLog" (
    "id" UUID NOT NULL,
    "orgId" UUID NOT NULL,
    "bookingId" UUID NOT NULL,
    "provider" TEXT NOT NULL,
    "operation" TEXT NOT NULL,
    "audioSeconds" INTEGER NOT NULL DEFAULT 0,
    "inputTokens" INTEGER NOT NULL DEFAULT 0,
    "outputTokens" INTEGER NOT NULL DEFAULT 0,
    "estimatedCostUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AiUsageLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AiProcessingJob_orgId_idx" ON "AiProcessingJob"("orgId");

-- CreateIndex
CREATE INDEX "AiProcessingJob_status_nextRunAt_idx" ON "AiProcessingJob"("status", "nextRunAt");

-- CreateIndex
CREATE UNIQUE INDEX "AiProcessingJob_recordingId_jobType_key" ON "AiProcessingJob"("recordingId", "jobType");

-- CreateIndex
CREATE UNIQUE INDEX "MeetingTranscript_bookingId_key" ON "MeetingTranscript"("bookingId");

-- CreateIndex
CREATE INDEX "MeetingTranscript_orgId_idx" ON "MeetingTranscript"("orgId");

-- CreateIndex
CREATE UNIQUE INDEX "MeetingMom_bookingId_key" ON "MeetingMom"("bookingId");

-- CreateIndex
CREATE INDEX "MeetingMom_orgId_idx" ON "MeetingMom"("orgId");

-- CreateIndex
CREATE INDEX "BookingActionItem_orgId_idx" ON "BookingActionItem"("orgId");

-- CreateIndex
CREATE INDEX "BookingActionItem_bookingId_completed_idx" ON "BookingActionItem"("bookingId", "completed");

-- CreateIndex
CREATE INDEX "AiUsageLog_orgId_idx" ON "AiUsageLog"("orgId");

-- CreateIndex
CREATE INDEX "AiUsageLog_orgId_bookingId_idx" ON "AiUsageLog"("orgId", "bookingId");

-- AddForeignKey
ALTER TABLE "AiProcessingJob" ADD CONSTRAINT "AiProcessingJob_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AiProcessingJob" ADD CONSTRAINT "AiProcessingJob_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AiProcessingJob" ADD CONSTRAINT "AiProcessingJob_recordingId_fkey" FOREIGN KEY ("recordingId") REFERENCES "MeetingRecording"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MeetingTranscript" ADD CONSTRAINT "MeetingTranscript_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MeetingTranscript" ADD CONSTRAINT "MeetingTranscript_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MeetingTranscript" ADD CONSTRAINT "MeetingTranscript_recordingId_fkey" FOREIGN KEY ("recordingId") REFERENCES "MeetingRecording"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MeetingMom" ADD CONSTRAINT "MeetingMom_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MeetingMom" ADD CONSTRAINT "MeetingMom_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingActionItem" ADD CONSTRAINT "BookingActionItem_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingActionItem" ADD CONSTRAINT "BookingActionItem_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AiUsageLog" ADD CONSTRAINT "AiUsageLog_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AiUsageLog" ADD CONSTRAINT "AiUsageLog_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;
