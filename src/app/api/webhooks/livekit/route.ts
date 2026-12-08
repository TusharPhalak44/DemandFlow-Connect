import { NextResponse } from "next/server";
import { BookingStatus, RecordingStatus } from "@prisma/client";
import { getPrisma } from "@/lib/db";
import { receiveLiveKitWebhookEvent } from "@/features/rooms/server/livekit-service";
import { resolveBookingStatusOnRoomEvent } from "@/features/rooms/lib/room-window";
import { enqueueRecordingJob } from "@/features/ai-mom/server/job-queue";

function extractBookingIdFromRoomName(roomName?: string): string | null {
  if (!roomName || !roomName.startsWith("dfc-")) return null;
  const candidate = roomName.slice(4);
  return candidate.length >= 32 ? candidate : null;
}

export async function POST(request: Request) {
  try {
    const rawBody = await request.text();
    const authHeader = request.headers.get("authorization");
    const event = await receiveLiveKitWebhookEvent(rawBody, authHeader);
    const prisma = getPrisma();

    if (event.event === "egress_ended" && event.egressInfo?.egressId) {
      const egressId = event.egressInfo.egressId;
      const rec = await prisma.meetingRecording.findUnique({ where: { egressId } });
      if (rec) {
        const failed = Boolean(event.egressInfo.error);
        const firstFile = event.egressInfo.fileResults?.[0];
        const durationSec = firstFile?.duration
          ? Math.round(Number(firstFile.duration) / 1e9)
          : rec.durationSec;

        await prisma.meetingRecording.update({
          where: { id: rec.id },
          data: {
            status: failed ? RecordingStatus.FAILED : RecordingStatus.READY,
            endedAt: new Date(),
            durationSec: durationSec ?? null,
            sizeBytes: firstFile?.size ? Number(firstFile.size) : rec.sizeBytes,
            playbackUrl: firstFile?.location || `/api/recordings/${rec.id}/download`,
            transcriptStatus: failed ? "FAILED" : "READY_FOR_TRANSCRIPTION",
            lastError: event.egressInfo.error || null,
          },
        });

        if (!failed) {
          await enqueueRecordingJob({
            orgId: rec.orgId,
            bookingId: rec.bookingId,
            recordingId: rec.id,
          }).catch(() => null);
        }
      }
    }

    if (event.event === "room_finished") {
      const bookingId = extractBookingIdFromRoomName(event.room?.name);
      if (bookingId) {
        const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
        if (booking && booking.status === BookingStatus.IN_PROGRESS) {
          const next = resolveBookingStatusOnRoomEvent(booking.status, "meeting_ended");
          await prisma.booking.update({
            where: { id: booking.id },
            data: { status: next as BookingStatus, roomEndedAt: new Date() },
          });
          await prisma.auditLog.create({
            data: {
              orgId: booking.orgId,
              actorId: null,
              action: "room.finished_webhook",
              entity: "Booking",
              entityId: booking.id,
              details: { roomName: event.room?.name },
            },
          });
        }
      }
    }

    return NextResponse.json({ ok: true, event: event.event });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invalid LiveKit webhook" },
      { status: 401 },
    );
  }
}
