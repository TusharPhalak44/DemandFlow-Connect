import { NextRequest, NextResponse } from "next/server";
import { getPublicMeetingTypeBookingData } from "@/features/public-booking/server/public-booking-service";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ username: string; slug: string }> },
) {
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
