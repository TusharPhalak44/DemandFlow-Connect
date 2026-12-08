import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { AuthError } from "@/features/auth/server/permissions";
import { RoomAccessError } from "@/features/rooms/server/room-service";
import { AiConsentRequiredError } from "@/features/ai-mom/lib/mom-schema";
import {
  generateHostLiveAiAssist,
  HostOnlyLiveAssistError,
} from "@/features/ai-mom/server/notes-service";

export async function POST(
  request: Request,
  context: { params: Promise<{ bookingId: string }> },
) {
  try {
    const session = await auth();
    const { bookingId } = await context.params;
    const body = (await request.json().catch(() => ({}))) as {
      guestToken?: string;
      recentLines?: unknown;
    };

    const recentLines = Array.isArray(body.recentLines)
      ? body.recentLines.filter((l): l is string => typeof l === "string")
      : [];

    const result = await generateHostLiveAiAssist({
      bookingId,
      session,
      guestToken: body.guestToken ?? null,
      recentLines,
    });
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof HostOnlyLiveAssistError) {
      return NextResponse.json(
        { error: err.message, code: "HOST_ONLY" },
        { status: 403 },
      );
    }
    if (err instanceof AiConsentRequiredError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: 403 },
      );
    }
    if (err instanceof RoomAccessError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Live AI Assist failed" },
      { status: 500 },
    );
  }
}
