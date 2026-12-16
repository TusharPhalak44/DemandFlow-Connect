import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { AuthError, requireRole } from "@/features/auth/server/permissions";
import { connectGoogleCalendarFromCallback } from "@/features/calendar/server/calendar-service";
import { OAUTH_STATE_COOKIE } from "@/features/calendar/server/google-client";

export async function GET(request: NextRequest) {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const session = await auth();

  let actor;
  try {
    actor = requireRole(session, ["ADMIN", "CAMPAIGN_MANAGER", "REP"]);
  } catch (err) {
    if (err instanceof AuthError && err.status === 403) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    return NextResponse.redirect(new URL("/signin", baseUrl));
  }

  const returnPath = actor.role === "ADMIN" ? "/settings" : "/settings/meeting-types";
  const { searchParams } = request.nextUrl;
  const oauthError = searchParams.get("error");
  if (oauthError) {
    return NextResponse.redirect(
      new URL(`${returnPath}?calendarError=${encodeURIComponent(oauthError)}`, baseUrl),
    );
  }

  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const expectedState = request.cookies.get(OAUTH_STATE_COOKIE)?.value;

  if (!code || !state || !expectedState || state !== expectedState) {
    return NextResponse.redirect(
      new URL(`${returnPath}?calendarError=invalid_oauth_state`, baseUrl),
    );
  }

  try {
    await connectGoogleCalendarFromCallback({
      orgId: actor.orgId,
      userId: actor.id,
      code,
    });
    const res = NextResponse.redirect(new URL(`${returnPath}?calendar=connected`, baseUrl));
    res.cookies.delete(OAUTH_STATE_COOKIE);
    return res;
  } catch (err) {
    const message = err instanceof Error ? err.message : "calendar_connect_failed";
    const res = NextResponse.redirect(
      new URL(`${returnPath}?calendarError=${encodeURIComponent(message)}`, baseUrl),
    );
    res.cookies.delete(OAUTH_STATE_COOKIE);
    return res;
  }
}
