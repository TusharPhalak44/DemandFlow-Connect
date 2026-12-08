import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { auth } from "@/auth";
import { AuthError } from "@/features/auth/server/permissions";
import { AiConsentRequiredError } from "@/features/ai-mom/lib/mom-schema";
import {
  getBookingNotesBundle,
  NotesServiceError,
  setBookingAiConsent,
  updateBookingMomForActor,
} from "@/features/ai-mom/server/notes-service";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth();
    const { id } = await context.params;
    const bundle = await getBookingNotesBundle(session, id);
    return NextResponse.json(bundle);
  } catch (err) {
    if (err instanceof AuthError || err instanceof NotesServiceError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load meeting notes" },
      { status: 500 },
    );
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth();
    const { id } = await context.params;
    const body = (await request.json()) as Record<string, unknown>;

    if (typeof body.aiConsentGranted === "boolean" && !("summary" in body)) {
      const updated = await setBookingAiConsent(session, id, body.aiConsentGranted);
      return NextResponse.json(updated);
    }

    const updated = await updateBookingMomForActor(session, id, body);
    return NextResponse.json(updated);
  } catch (err) {
    if (err instanceof AuthError || err instanceof NotesServiceError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    if (err instanceof AiConsentRequiredError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: 403 });
    }
    if (err instanceof ZodError) {
      return NextResponse.json(
        { error: "Invalid MoM payload", issues: err.flatten() },
        { status: 400 },
      );
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update meeting notes" },
      { status: 500 },
    );
  }
}
