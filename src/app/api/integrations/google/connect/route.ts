import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { requireRole } from "@/features/auth/server/permissions";
import {
  buildGoogleCalendarAuthUrl,
  isGoogleCalendarOAuthConfigured,
} from "@/features/calendar/server/google-client";

export const OAUTH_STATE_COOKIE = "dfc_gcal_state";

export async function GET() {
  const session = await auth();
  try {
    requireRole(session, ["ADMIN", "CAMPAIGN_MANAGER", "REP"]);
  } catch {
    return NextResponse.redirect(new URL("/signin?callbackUrl=/settings", process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"));
  }

  if (!isGoogleCalendarOAuthConfigured()) {
    return NextResponse.json(
      { error: "GOOGLE_CALENDAR_CLIENT_ID and GOOGLE_CALENDAR_CLIENT_SECRET must be set in .env.local." },
      { status: 500 },
    );
  }

  const state = crypto.randomBytes(24).toString("hex");
  const authUrl = buildGoogleCalendarAuthUrl(state);

  const response = NextResponse.redirect(authUrl);
  response.cookies.set(OAUTH_STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 600,
  });
  return response;
}
