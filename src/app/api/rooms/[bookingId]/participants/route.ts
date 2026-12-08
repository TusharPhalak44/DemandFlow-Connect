import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import {
  RoomAccessError,
  moderateRoomParticipant,
} from "@/features/rooms/server/room-service";

const moderateSchema = z.object({
  participantIdentity: z.string().min(1).max(160),
  action: z.enum(["mute", "remove"]),
  trackSid: z.string().optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ bookingId: string }> },
) {
  try {
    const session = await auth();
    const { bookingId } = await context.params;
    const raw = await request.json();
    const parsed = moderateSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid moderation request" },
        { status: 400 },
      );
    }

    const result = await moderateRoomParticipant({
      bookingId,
      session,
      participantIdentity: parsed.data.participantIdentity,
      action: parsed.data.action,
      trackSid: parsed.data.trackSid,
    });
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof RoomAccessError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Moderation failed" },
      { status: 500 },
    );
  }
}
