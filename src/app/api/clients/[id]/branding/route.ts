import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { auth } from "@/auth";
import { AuthError } from "@/features/auth/server/permissions";
import {
  PortalAccessError,
  updateClientBrandingForActor,
} from "@/features/portal/server/portal-service";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth();
    const { id } = await context.params;
    const body = await request.json();
    const updated = await updateClientBrandingForActor(session, id, body);
    return NextResponse.json(updated);
  } catch (err) {
    if (err instanceof AuthError || err instanceof PortalAccessError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    if (err instanceof ZodError) {
      return NextResponse.json(
        { error: "Invalid branding payload", issues: err.flatten() },
        { status: 400 },
      );
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update branding" },
      { status: 500 },
    );
  }
}
