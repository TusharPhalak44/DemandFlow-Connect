import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { GET as handleIntegrationsGoogleCallback } from "@/app/api/integrations/google/callback/route";

/**
 * Alias route for Google Calendar OAuth callback (/api/calendar/google/callback).
 * Delegates directly to /api/integrations/google/callback after verifying session.
 */
export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
    return NextResponse.redirect(new URL("/signin", baseUrl));
  }
  return handleIntegrationsGoogleCallback(request);
}
