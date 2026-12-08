import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { AuthError } from "@/features/auth/server/permissions";
import { getAnalyticsForActor } from "@/features/analytics/server/analytics-service";

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    const sp = request.nextUrl.searchParams;
    const data = await getAnalyticsForActor(session, {
      from: sp.get("from"),
      to: sp.get("to"),
      clientId: sp.get("clientId"),
      campaignId: sp.get("campaignId"),
      repId: sp.get("repId"),
      agentId: sp.get("agentId"),
      timezone: sp.get("tz"),
    });
    return NextResponse.json(data);
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to compute analytics" },
      { status: 500 },
    );
  }
}
