import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import {
  RoomAccessError,
  recordRoomSessionEvent,
} from "@/features/rooms/server/room-service";

const sessionSchema = z.object({
  event: z.enum(["participant_left", "meeting_ended"]),
  guestToken: z.string().optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ bookingId: string }> },
) {
  try {
    const session = await auth();
    const { bookingId } = await context.params;
    const raw = await request.json();
    const parsed = sessionSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid room session event" },
        { status: 400 },
      );
    }

    const result = await recordRoomSessionEvent({
      bookingId,
      event: parsed.data.event,
      session,
      guestToken: parsed.data.guestToken,
    });
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof RoomAccessError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Session update failed" },
      { status: 500 },
    );
  }
}
