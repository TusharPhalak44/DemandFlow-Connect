import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { auth } from "@/auth";
import { AuthError, requireRole } from "@/features/auth/server/permissions";
import {
  getOrgNotificationSettings,
  runDigestForOrgs,
  updateOrgNotificationSettings,
} from "@/features/notifications/server/notification-service";

export async function GET() {
  try {
    const session = await auth();
    const data = await getOrgNotificationSettings(session);
    return NextResponse.json(data);
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load settings" },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await auth();
    const body = await request.json();
    const updated = await updateOrgNotificationSettings(session, body);
    return NextResponse.json(updated);
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    if (err instanceof ZodError) {
      return NextResponse.json(
        { error: "Invalid notification settings", issues: err.flatten() },
        { status: 400 },
      );
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save settings" },
      { status: 400 },
    );
  }
}

export async function POST() {
  try {
    const session = await auth();
    const actor = requireRole(session, ["ADMIN"]);
    const summary = await runDigestForOrgs(actor.orgId);
    return NextResponse.json({ ok: true, ...summary });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to run test digest" },
      { status: 500 },
    );
  }
}
