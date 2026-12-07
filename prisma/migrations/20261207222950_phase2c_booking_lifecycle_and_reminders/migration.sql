-- CreateEnum
CREATE TYPE "ReminderType" AS ENUM ('REMINDER_24H', 'REMINDER_1H');

-- CreateEnum
CREATE TYPE "ReminderRecipientRole" AS ENUM ('PROSPECT', 'REP');

-- CreateEnum
CREATE TYPE "ReminderStatus" AS ENUM ('PENDING', 'PROCESSING', 'SENT', 'SKIPPED', 'FAILED');

-- AlterTable
ALTER TABLE "Booking" ADD COLUMN     "cancellationReason" TEXT,
ADD COLUMN     "cancelledAt" TIMESTAMP(3),
ADD COLUMN     "icsSequence" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "outcomeNotes" TEXT,
ADD COLUMN     "prospectTimezone" TEXT NOT NULL DEFAULT 'Asia/Kolkata',
ADD COLUMN     "rescheduleCount" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "BookingReminder" (
    "id" UUID NOT NULL,
    "orgId" UUID NOT NULL,
    "bookingId" UUID NOT NULL,
    "reminderType" "ReminderType" NOT NULL,
    "recipientRole" "ReminderRecipientRole" NOT NULL,
    "recipientEmail" TEXT NOT NULL,
    "recipientTimezone" TEXT NOT NULL DEFAULT 'Asia/Kolkata',
    "scheduledFor" TIMESTAMP(3) NOT NULL,
    "sentAt" TIMESTAMP(3),
    "status" "ReminderStatus" NOT NULL DEFAULT 'PENDING',
    "providerMessageId" TEXT,
    "lastError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BookingReminder_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "BookingReminder_orgId_idx" ON "BookingReminder"("orgId");

-- CreateIndex
CREATE INDEX "BookingReminder_status_scheduledFor_idx" ON "BookingReminder"("status", "scheduledFor");

-- CreateIndex
CREATE UNIQUE INDEX "BookingReminder_bookingId_reminderType_recipientRole_schedu_key" ON "BookingReminder"("bookingId", "reminderType", "recipientRole", "scheduledFor");

-- CreateIndex
CREATE INDEX "Booking_orgId_startAt_idx" ON "Booking"("orgId", "startAt");

-- AddForeignKey
ALTER TABLE "BookingReminder" ADD CONSTRAINT "BookingReminder_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingReminder" ADD CONSTRAINT "BookingReminder_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;
