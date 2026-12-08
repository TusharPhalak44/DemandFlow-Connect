import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import {
  RoomAccessError,
  getLobbyStatusForGuest,
  listLobbyEntriesForHost,
  requestLobbyEntry,
} from "@/features/rooms/server/room-service";

const requestSchema = z.object({
  guestToken: z.string().optional(),
  guestSessionId: z.string().min(6).max(80),
  displayName: z.string().trim().max(120).optional(),
});

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ bookingId: string }> },
) {
  try {
    const session = await auth();
    const { bookingId } = await context.params;
    const sp = request.nextUrl.searchParams;
    const guestSessionId = sp.get("guestSessionId");
    const guestToken = sp.get("guestToken");

    if (guestSessionId) {
      const status = await getLobbyStatusForGuest({
        bookingId,
        session,
        guestToken,
        guestSessionId,
      });
      return NextResponse.json(status);
    }

    const entries = await listLobbyEntriesForHost({ bookingId, session });
    return NextResponse.json({ entries });
  } catch (err) {
    if (err instanceof RoomAccessError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to query lobby" },
      { status: 500 },
    );
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ bookingId: string }> },
) {
  try {
    const session = await auth();
    const { bookingId } = await context.params;
    const raw = await request.json();
    const parsed = requestSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid lobby request" },
        { status: 400 },
      );
    }

    const entry = await requestLobbyEntry({
      bookingId,
      session,
      guestToken: parsed.data.guestToken,
      guestSessionId: parsed.data.guestSessionId,
      displayName: parsed.data.displayName,
    });
    return NextResponse.json(
      {
        entry: {
          id: entry.id,
          status: entry.status,
          guestName: entry.guestName,
        },
      },
      { status: 201 },
    );
  } catch (err) {
    if (err instanceof RoomAccessError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lobby request failed" },
      { status: 500 },
    );
  }
}
