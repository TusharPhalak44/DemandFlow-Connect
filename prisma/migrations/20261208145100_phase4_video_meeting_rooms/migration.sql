-- CreateEnum
CREATE TYPE "RoomLobbyStatus" AS ENUM ('WAITING', 'ADMITTED', 'DENIED', 'LEFT');

-- CreateEnum
CREATE TYPE "RoomSenderRole" AS ENUM ('HOST', 'GUEST');

-- CreateEnum
CREATE TYPE "RecordingStatus" AS ENUM ('STARTING', 'RECORDING', 'PROCESSING', 'READY', 'FAILED');

-- CreateEnum
CREATE TYPE "RecordingStorageProvider" AS ENUM ('S3', 'LOCAL');

-- AlterEnum
ALTER TYPE "BookingStatus" ADD VALUE 'IN_PROGRESS';

-- AlterTable
ALTER TABLE "Booking" ADD COLUMN     "roomEndedAt" TIMESTAMP(3),
ADD COLUMN     "roomStartedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "RoomLobbyEntry" (
    "id" UUID NOT NULL,
    "orgId" UUID NOT NULL,
    "bookingId" UUID NOT NULL,
    "guestSessionId" VARCHAR(80) NOT NULL,
    "guestName" TEXT NOT NULL,
    "guestEmail" TEXT NOT NULL,
    "status" "RoomLobbyStatus" NOT NULL DEFAULT 'WAITING',
    "requestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decidedAt" TIMESTAMP(3),
    "decidedByUserId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RoomLobbyEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RoomMessage" (
    "id" UUID NOT NULL,
    "orgId" UUID NOT NULL,
    "bookingId" UUID NOT NULL,
    "senderRole" "RoomSenderRole" NOT NULL DEFAULT 'HOST',
    "senderUserId" UUID,
    "senderName" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "attachmentUrl" TEXT,
    "attachmentName" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RoomMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MeetingRecording" (
    "id" UUID NOT NULL,
    "orgId" UUID NOT NULL,
    "bookingId" UUID NOT NULL,
    "egressId" TEXT,
    "status" "RecordingStatus" NOT NULL DEFAULT 'STARTING',
    "storageProvider" "RecordingStorageProvider" NOT NULL DEFAULT 'LOCAL',
    "storageKey" TEXT,
    "playbackUrl" TEXT,
    "mimeType" TEXT NOT NULL DEFAULT 'video/mp4',
    "durationSec" INTEGER,
    "sizeBytes" INTEGER,
    "startedByUserId" UUID,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endedAt" TIMESTAMP(3),
    "transcriptStatus" TEXT NOT NULL DEFAULT 'PENDING',
    "lastError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MeetingRecording_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RoomLobbyEntry_orgId_idx" ON "RoomLobbyEntry"("orgId");

-- CreateIndex
CREATE INDEX "RoomLobbyEntry_bookingId_status_idx" ON "RoomLobbyEntry"("bookingId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "RoomLobbyEntry_bookingId_guestSessionId_key" ON "RoomLobbyEntry"("bookingId", "guestSessionId");

-- CreateIndex
CREATE INDEX "RoomMessage_orgId_idx" ON "RoomMessage"("orgId");

-- CreateIndex
CREATE INDEX "RoomMessage_bookingId_createdAt_idx" ON "RoomMessage"("bookingId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "MeetingRecording_egressId_key" ON "MeetingRecording"("egressId");

-- CreateIndex
CREATE INDEX "MeetingRecording_orgId_idx" ON "MeetingRecording"("orgId");

-- CreateIndex
CREATE INDEX "MeetingRecording_bookingId_createdAt_idx" ON "MeetingRecording"("bookingId", "createdAt");

-- AddForeignKey
ALTER TABLE "RoomLobbyEntry" ADD CONSTRAINT "RoomLobbyEntry_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoomLobbyEntry" ADD CONSTRAINT "RoomLobbyEntry_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoomMessage" ADD CONSTRAINT "RoomMessage_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoomMessage" ADD CONSTRAINT "RoomMessage_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MeetingRecording" ADD CONSTRAINT "MeetingRecording_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MeetingRecording" ADD CONSTRAINT "MeetingRecording_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;
