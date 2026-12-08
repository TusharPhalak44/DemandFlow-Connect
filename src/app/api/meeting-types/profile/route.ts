import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { AuthError } from "@/features/auth/server/permissions";
import { updateRepPublicProfile } from "@/features/meeting-types/server/meeting-type-service";

export async function PATCH(request: Request) {
  try {
    const session = await auth();
    const body = (await request.json()) as Record<string, unknown>;
    const targetUserId = typeof body.userId === "string" ? body.userId : undefined;
    const updated = await updateRepPublicProfile(session, body as never, targetUserId);
    return NextResponse.json({ profile: updated });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update public profile" },
      { status: 400 },
    );
  }
}
