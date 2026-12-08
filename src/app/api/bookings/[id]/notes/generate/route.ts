import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { AuthError } from "@/features/auth/server/permissions";
import { AiConsentRequiredError } from "@/features/ai-mom/lib/mom-schema";
import {
  generateBookingNotesForActor,
  NotesServiceError,
} from "@/features/ai-mom/server/notes-service";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth();
    const { id } = await context.params;
    const body = (await request.json().catch(() => ({}))) as {
      forceRegenerateTranscript?: boolean;
    };

    const bundle = await generateBookingNotesForActor(session, id, {
      forceRegenerateTranscript: Boolean(body.forceRegenerateTranscript),
    });
    return NextResponse.json(bundle);
  } catch (err) {
    if (err instanceof AuthError || err instanceof NotesServiceError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    if (err instanceof AiConsentRequiredError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: 403 },
      );
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to generate AI notes" },
      { status: 500 },
    );
  }
}
