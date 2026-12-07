import { NextRequest, NextResponse } from "next/server";
import { addDays, subDays } from "date-fns";
import { auth } from "@/auth";
import { AuthError } from "@/features/auth/server/permissions";
import { getMasterCalendarData } from "@/features/calendar-view/server/calendar-bookings-service";

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    const sp = request.nextUrl.searchParams;
    const now = new Date();
    const fromParam = sp.get("from");
    const toParam = sp.get("to");

    const fromUtc = fromParam ? new Date(fromParam) : subDays(now, 14);
    const toUtc = toParam ? new Date(toParam) : addDays(now, 35);

    if (Number.isNaN(fromUtc.getTime()) || Number.isNaN(toUtc.getTime())) {
      return NextResponse.json({ error: "Invalid from/to date range" }, { status: 400 });
    }

    const data = await getMasterCalendarData({
      session,
      fromUtc,
      toUtc,
      clientId: sp.get("clientId") ?? undefined,
      campaignId: sp.get("campaignId") ?? undefined,
      repId: sp.get("repId") ?? undefined,
      status: sp.get("status") ?? undefined,
    });

    return NextResponse.json(data);
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load calendar bookings" },
      { status: 500 },
    );
  }
}
