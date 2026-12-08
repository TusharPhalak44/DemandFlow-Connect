import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import {
  RoomAccessError,
  issueRoomTokenForCaller,
} from "@/features/rooms/server/room-service";

const bodySchema = z.object({
  guestToken: z.string().optional(),
  guestSessionId: z.string().max(80).optional(),
  displayName: z.string().trim().max(120).optional(),
  hostOverrideEarly: z.boolean().optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ bookingId: string }> },
) {
  try {
    const session = await auth();
    const { bookingId } = await context.params;
    const raw = await request.json().catch(() => ({}));
    const parsed = bodySchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid token request" },
        { status: 400 },
      );
    }

    const result = await issueRoomTokenForCaller({
      bookingId,
      session,
      guestToken: parsed.data.guestToken,
      guestSessionId: parsed.data.guestSessionId,
      displayName: parsed.data.displayName,
      hostOverrideEarly: parsed.data.hostOverrideEarly,
    });

    if (!result.admitted) {
      return NextResponse.json(result, { status: 202 });
    }
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof RoomAccessError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to issue room token" },
      { status: 500 },
    );
  }
}
