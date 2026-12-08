import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { AuthError } from "@/features/auth/server/permissions";
import { getAnalyticsForActor } from "@/features/analytics/server/analytics-service";
import { buildAnalyticsCsv } from "@/features/analytics/lib/compute-analytics";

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

    const csv = buildAnalyticsCsv(data.report);
    const dateStamp = new Date().toISOString().slice(0, 10);

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="demandflow-analytics-${dateStamp}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to export CSV" },
      { status: 500 },
    );
  }
}
