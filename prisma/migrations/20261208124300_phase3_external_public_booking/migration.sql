-- CreateEnum
CREATE TYPE "MeetingLocationType" AS ENUM ('GOOGLE_MEET', 'PHONE', 'IN_PERSON');

-- AlterTable
ALTER TABLE "Booking" ADD COLUMN     "meetingTypeId" UUID;

-- AlterTable
ALTER TABLE "SlotHold" ADD COLUMN     "holdSessionId" TEXT,
ADD COLUMN     "meetingTypeId" UUID,
ALTER COLUMN "campaignId" DROP NOT NULL,
ALTER COLUMN "heldByUserId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "publicBio" TEXT,
ADD COLUMN     "publicNoIndex" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "username" TEXT;

-- CreateTable
CREATE TABLE "MeetingType" (
    "id" UUID NOT NULL,
    "orgId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "slug" VARCHAR(80) NOT NULL,
    "description" TEXT,
    "durationMin" INTEGER NOT NULL DEFAULT 30,
    "locationType" "MeetingLocationType" NOT NULL DEFAULT 'GOOGLE_MEET',
    "locationDetails" TEXT,
    "bufferBefore" INTEGER NOT NULL DEFAULT 10,
    "bufferAfter" INTEGER NOT NULL DEFAULT 10,
    "minNoticeMin" INTEGER NOT NULL DEFAULT 120,
    "maxDaysAhead" INTEGER NOT NULL DEFAULT 21,
    "dailyCap" INTEGER NOT NULL DEFAULT 6,
    "workingHours" JSONB,
    "blackoutDates" JSONB NOT NULL DEFAULT '[]',
    "intakeQuestions" JSONB NOT NULL DEFAULT '[]',
    "colorId" INTEGER NOT NULL DEFAULT 1,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MeetingType_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MeetingType_orgId_idx" ON "MeetingType"("orgId");

-- CreateIndex
CREATE INDEX "MeetingType_userId_active_idx" ON "MeetingType"("userId", "active");

-- CreateIndex
CREATE UNIQUE INDEX "MeetingType_userId_slug_key" ON "MeetingType"("userId", "slug");

-- CreateIndex
CREATE INDEX "Booking_orgId_meetingTypeId_idx" ON "Booking"("orgId", "meetingTypeId");

-- CreateIndex
CREATE INDEX "SlotHold_meetingTypeId_startAt_idx" ON "SlotHold"("meetingTypeId", "startAt");

-- CreateIndex
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");

-- AddForeignKey
ALTER TABLE "MeetingType" ADD CONSTRAINT "MeetingType_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MeetingType" ADD CONSTRAINT "MeetingType_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SlotHold" ADD CONSTRAINT "SlotHold_meetingTypeId_fkey" FOREIGN KEY ("meetingTypeId") REFERENCES "MeetingType"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_meetingTypeId_fkey" FOREIGN KEY ("meetingTypeId") REFERENCES "MeetingType"("id") ON DELETE SET NULL ON UPDATE CASCADE;

