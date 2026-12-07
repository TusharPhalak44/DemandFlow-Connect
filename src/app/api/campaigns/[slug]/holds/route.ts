import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { formatActionError } from "@/features/team/server/team-service";
import { createCampaignSlotHold } from "@/features/scheduling/server/booking-service";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> },
) {
  try {
    const session = await auth();
    const { slug } = await context.params;
    const body = await request.json();
    const hold = await createCampaignSlotHold(session, slug, body);
    return NextResponse.json({ hold }, { status: 201 });
  } catch (err) {
    const formatted = formatActionError(err);
    return NextResponse.json({ error: formatted.error }, { status: formatted.status });
  }
}
