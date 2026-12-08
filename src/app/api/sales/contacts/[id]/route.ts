import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { auth } from "@/auth";
import { AuthError } from "@/features/auth/server/permissions";
import {
  getContactTimelineForActor,
  SalesServiceError,
  updateContactNextStepForActor,
} from "@/features/sales/server/sales-service";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth();
    const { id } = await context.params;
    const data = await getContactTimelineForActor(session, id);
    return NextResponse.json(data);
  } catch (err) {
    if (err instanceof AuthError || err instanceof SalesServiceError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load contact timeline" },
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
    const body = await request.json();
    const updated = await updateContactNextStepForActor(session, id, body);
    return NextResponse.json(updated);
  } catch (err) {
    if (err instanceof AuthError || err instanceof SalesServiceError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    if (err instanceof ZodError) {
      return NextResponse.json(
        { error: "Invalid next-step update", issues: err.flatten() },
        { status: 400 },
      );
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update contact" },
      { status: 500 },
    );
  }
}
