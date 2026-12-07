import { NextRequest, NextResponse } from "next/server";
import { syncAllActiveCalendarConnections } from "@/features/calendar/server/calendar-service";

export async function POST(request: NextRequest) {
  const expected = process.env.CRON_SECRET?.trim();
  const authHeader = request.headers.get("authorization") ?? "";
  const token = authHeader.replace(/^Bearer\s+/i, "").trim();

  if (!expected || token !== expected) {
    return NextResponse.json({ error: "Unauthorized cron invocation" }, { status: 401 });
  }

  const summary = await syncAllActiveCalendarConnections();
  return NextResponse.json({ ok: true, ...summary });
}
