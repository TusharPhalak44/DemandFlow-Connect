import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { auth } from "@/auth";
import { AuthError } from "@/features/auth/server/permissions";
import {
  deleteActionItemForBooking,
  NotesServiceError,
  updateActionItemForBooking,
} from "@/features/ai-mom/server/notes-service";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string; itemId: string }> },
) {
  try {
    const session = await auth();
    const { id, itemId } = await context.params;
    const body = await request.json();
    const updated = await updateActionItemForBooking(session, id, itemId, body);
    return NextResponse.json(updated);
  } catch (err) {
    if (err instanceof AuthError || err instanceof NotesServiceError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    if (err instanceof ZodError) {
      return NextResponse.json(
        { error: "Invalid action item update", issues: err.flatten() },
        { status: 400 },
      );
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update action item" },
      { status: 500 },
    );
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string; itemId: string }> },
) {
  try {
    const session = await auth();
    const { id, itemId } = await context.params;
    const result = await deleteActionItemForBooking(session, id, itemId);
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof AuthError || err instanceof NotesServiceError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to delete action item" },
      { status: 500 },
    );
  }
}
