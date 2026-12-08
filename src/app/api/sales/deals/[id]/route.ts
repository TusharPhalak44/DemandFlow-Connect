import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { auth } from "@/auth";
import { AuthError } from "@/features/auth/server/permissions";
import {
  deleteDealForActor,
  SalesServiceError,
  updateDealForActor,
} from "@/features/sales/server/sales-service";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth();
    const { id } = await context.params;
    const body = await request.json();
    const updated = await updateDealForActor(session, id, body);
    return NextResponse.json(updated);
  } catch (err) {
    if (err instanceof AuthError || err instanceof SalesServiceError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    if (err instanceof ZodError) {
      return NextResponse.json(
        { error: "Invalid deal update", issues: err.flatten() },
        { status: 400 },
      );
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update deal" },
      { status: 500 },
    );
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth();
    const { id } = await context.params;
    const res = await deleteDealForActor(session, id);
    return NextResponse.json(res);
  } catch (err) {
    if (err instanceof AuthError || err instanceof SalesServiceError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to delete deal" },
      { status: 500 },
    );
  }
}
