import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { AuthError } from "@/features/auth/server/permissions";
import {
  listNotificationsForActor,
  markNotificationsReadForActor,
} from "@/features/notifications/server/notification-service";

export async function GET() {
  try {
    const session = await auth();
    const data = await listNotificationsForActor(session);
    return NextResponse.json(data);
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load notifications" },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await auth();
    const body = (await request.json().catch(() => ({}))) as {
      notificationId?: string;
    };
    const res = await markNotificationsReadForActor(
      session,
      body.notificationId ?? null,
    );
    return NextResponse.json(res);
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to mark read" },
      { status: 500 },
    );
  }
}
