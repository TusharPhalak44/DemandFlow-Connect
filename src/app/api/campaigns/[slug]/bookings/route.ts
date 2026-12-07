import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { formatActionError } from "@/features/team/server/team-service";
import { confirmCampaignBooking } from "@/features/scheduling/server/booking-service";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> },
) {
  try {
    const session = await auth();
    const { slug } = await context.params;
    const body = await request.json();
    const result = await confirmCampaignBooking(session, slug, body);
    return NextResponse.json(result, {
      status: result.status === "confirmed" ? 201 : 200,
    });
  } catch (err) {
    const formatted = formatActionError(err);
    return NextResponse.json({ error: formatted.error }, { status: formatted.status });
  }
}
