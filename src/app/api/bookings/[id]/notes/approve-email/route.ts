import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { AuthError } from "@/features/auth/server/permissions";
import {
  approveAndEmailBookingMom,
  NotesServiceError,
} from "@/features/ai-mom/server/notes-service";

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth();
    const { id } = await context.params;
    const result = await approveAndEmailBookingMom(session, id);
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof AuthError || err instanceof NotesServiceError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to email MoM" },
      { status: 500 },
    );
  }
}
