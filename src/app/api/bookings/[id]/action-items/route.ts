import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { auth } from "@/auth";
import { AuthError } from "@/features/auth/server/permissions";
import {
  createActionItemForBooking,
  NotesServiceError,
} from "@/features/ai-mom/server/notes-service";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth();
    const { id } = await context.params;
    const body = await request.json();
    const created = await createActionItemForBooking(session, id, body);
    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError || err instanceof NotesServiceError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    if (err instanceof ZodError) {
      return NextResponse.json(
        { error: "Invalid action item", issues: err.flatten() },
        { status: 400 },
      );
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create action item" },
      { status: 500 },
    );
  }
}
