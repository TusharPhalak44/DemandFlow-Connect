import { NextRequest, NextResponse } from "next/server";
import {
  extractClientIp,
  publicSlotsLimiter,
} from "@/features/public-booking/server/rate-limit";
import { getPublicMeetingTypeBookingData } from "@/features/public-booking/server/public-booking-service";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ username: string; slug: string }> },
) {
  const ip = extractClientIp(request.headers);
  const limit = publicSlotsLimiter.check(`slots:${ip}`);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many slot requests from this IP. Please try again shortly." },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSec) },
      },
    );
  }

  try {
    const { username, slug } = await context.params;
    const tz = request.nextUrl.searchParams.get("tz") ?? undefined;
    const holdSessionId = request.nextUrl.searchParams.get("holdSessionId") ?? undefined;

    const data = await getPublicMeetingTypeBookingData({
      username,
      slug,
      viewerTimezone: tz,
      holdSessionId,
    });
    if (!data) {
      return NextResponse.json({ error: "Meeting type not found." }, { status: 404 });
    }
    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load slots" },
      { status: 500 },
    );
  }
}
