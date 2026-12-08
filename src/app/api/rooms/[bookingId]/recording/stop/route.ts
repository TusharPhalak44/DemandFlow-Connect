import { NextResponse } from "next/server";
import { auth } from "@/auth";
import {
  RoomAccessError,
  stopBookingRecording,
} from "@/features/rooms/server/room-service";

export async function POST(
  request: Request,
  context: { params: Promise<{ bookingId: string }> },
) {
  try {
    const session = await auth();
    const { bookingId } = await context.params;

    const contentType = request.headers.get("content-type") ?? "";
    let recordingId: string | undefined;
    let durationSec: number | undefined;
    let localBlob: Buffer | undefined;

    if (contentType.includes("multipart/form-data")) {
      const fd = await request.formData();
      const recId = fd.get("recordingId");
      const dur = fd.get("durationSec");
      const file = fd.get("file");
      if (typeof recId === "string" && recId) recordingId = recId;
      if (typeof dur === "string" && dur) durationSec = Number(dur) || undefined;
      if (file instanceof File) {
        const arr = await file.arrayBuffer();
        localBlob = Buffer.from(arr);
      }
    } else {
      const body = (await request.json().catch(() => ({}))) as {
        recordingId?: string;
        durationSec?: number;
      };
      recordingId = body.recordingId;
      durationSec = body.durationSec;
    }

    const result = await stopBookingRecording({
      bookingId,
      session,
      recordingId,
      durationSec,
      localBlob,
    });
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof RoomAccessError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to stop recording" },
      { status: 500 },
    );
  }
}
