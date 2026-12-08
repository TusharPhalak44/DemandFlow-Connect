import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { AuthError } from "@/features/auth/server/permissions";
import {
  resolveRoomCaller,
  RoomAccessError,
} from "@/features/rooms/server/room-service";
import {
  assertHostOnlyLiveAssist,
  HostOnlyLiveAssistError,
  setBookingAiConsent,
} from "@/features/ai-mom/server/notes-service";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ bookingId: string }> },
) {
  try {
    const session = await auth();
    const { bookingId } = await context.params;
    const body = (await request.json()) as {
      granted?: boolean;
      guestToken?: string;
    };

    const caller = await resolveRoomCaller({
      bookingId,
      session,
      guestToken: body.guestToken ?? null,
    });
    assertHostOnlyLiveAssist(caller.role);

    const updated = await setBookingAiConsent(
      session,
      bookingId,
      Boolean(body.granted),
    );
    return NextResponse.json(updated);
  } catch (err) {
    if (err instanceof HostOnlyLiveAssistError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    if (err instanceof RoomAccessError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update consent" },
      { status: 500 },
    );
  }
}
