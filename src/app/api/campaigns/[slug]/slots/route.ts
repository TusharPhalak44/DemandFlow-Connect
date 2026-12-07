import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { formatActionError } from "@/features/team/server/team-service";
import { getLiveCampaignBookingDesk } from "@/features/scheduling/server/booking-service";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> },
) {
  try {
    const session = await auth();
    const { slug } = await context.params;
    const tz = request.nextUrl.searchParams.get("tz") ?? undefined;
    const data = await getLiveCampaignBookingDesk(session, slug, tz);
    return NextResponse.json(data);
  } catch (err) {
    const formatted = formatActionError(err);
    return NextResponse.json({ error: formatted.error }, { status: formatted.status });
  }
}
