import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import {
  RoomAccessError,
  decideLobbyEntry,
} from "@/features/rooms/server/room-service";

const decisionSchema = z.object({
  decision: z.enum(["ADMIT", "DENY"]),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ bookingId: string; entryId: string }> },
) {
  try {
    const session = await auth();
    const { bookingId, entryId } = await context.params;
    const raw = await request.json();
    const parsed = decisionSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Decision must be ADMIT or DENY" },
        { status: 400 },
      );
    }

    const updated = await decideLobbyEntry({
      bookingId,
      entryId,
      decision: parsed.data.decision,
      session,
    });
    return NextResponse.json({
      entry: { id: updated.id, status: updated.status },
    });
  } catch (err) {
    if (err instanceof RoomAccessError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lobby decision failed" },
      { status: 500 },
    );
  }
}
