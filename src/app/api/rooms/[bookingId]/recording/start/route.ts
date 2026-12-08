import { NextResponse } from "next/server";
import { auth } from "@/auth";
import {
  RoomAccessError,
  startBookingRecording,
} from "@/features/rooms/server/room-service";

export async function POST(
  _request: Request,
  context: { params: Promise<{ bookingId: string }> },
) {
  try {
    const session = await auth();
    const { bookingId } = await context.params;
    const { recording, warning } = await startBookingRecording({
      bookingId,
      session,
    });
    return NextResponse.json(
      {
        recording: {
          id: recording.id,
          status: recording.status,
          storageProvider: recording.storageProvider,
          startedAt: recording.startedAt.toISOString(),
        },
        warning,
      },
      { status: 201 },
    );
  } catch (err) {
    if (err instanceof RoomAccessError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to start recording" },
      { status: 500 },
    );
  }
}
