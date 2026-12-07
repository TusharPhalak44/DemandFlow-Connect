import { NextRequest, NextResponse } from "next/server";
import { processDueBookingReminders } from "@/features/reminders/server/reminder-service";

function isAuthorizedCron(request: NextRequest): boolean {
  const expected = process.env.CRON_SECRET?.trim();
  if (!expected) return process.env.NODE_ENV !== "production";

  const authHeader = request.headers.get("authorization") ?? "";
  if (authHeader === `Bearer ${expected}`) return true;
  if (request.headers.get("x-cron-secret") === expected) return true;
  return false;
}

async function handleCron(request: NextRequest) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json({ error: "Unauthorized cron caller" }, { status: 401 });
  }

  try {
    const summary = await processDueBookingReminders(new Date());
    return NextResponse.json({ ok: true, ...summary });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Reminder cron failed" },
      { status: 500 },
    );
  }
}

export async function GET(request: NextRequest) {
  return handleCron(request);
}

export async function POST(request: NextRequest) {
  return handleCron(request);
}
