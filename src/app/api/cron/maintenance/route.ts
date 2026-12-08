import { NextRequest, NextResponse } from "next/server";
import { processDueBookingReminders } from "@/features/reminders/server/reminder-service";
import { syncAllActiveCalendarConnections } from "@/features/calendar/server/calendar-service";
import {
  enqueueReadyRecordings,
  processPendingAiJobs,
} from "@/features/ai-mom/server/job-queue";

function isAuthorizedCron(request: NextRequest): boolean {
  const expected = process.env.CRON_SECRET?.trim();
  if (!expected) return process.env.NODE_ENV !== "production";

  const authHeader = request.headers.get("authorization") ?? "";
  if (authHeader === `Bearer ${expected}`) return true;
  if (request.headers.get("x-cron-secret") === expected) return true;
  return false;
}

/**
 * Unified daily maintenance cron (Vercel Hobby compatible — max 2 daily crons).
 * Runs due booking reminders, Google Calendar sync, and consent-gated AI jobs.
 * On Vercel Pro (or external scheduler), call /api/cron/reminders, /api/cron/calendar-sync,
 * and /api/cron/ai-jobs independently every 5-15 minutes.
 */
async function handleMaintenance(request: NextRequest) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json(
      { error: "Unauthorized cron caller" },
      { status: 401 },
    );
  }

  const now = new Date();
  const [reminders, calendarSync, aiEnqueued] = await Promise.allSettled([
    processDueBookingReminders(now),
    syncAllActiveCalendarConnections(),
    enqueueReadyRecordings(),
  ]);
  const aiProcessed = await processPendingAiJobs(5, now).catch((err) => ({
    error: err instanceof Error ? err.message : "AI jobs failed",
  }));

  return NextResponse.json({
    ok: true,
    reminders:
      reminders.status === "fulfilled"
        ? reminders.value
        : { error: String(reminders.reason) },
    calendarSync:
      calendarSync.status === "fulfilled"
        ? calendarSync.value
        : { error: String(calendarSync.reason) },
    aiEnqueued:
      aiEnqueued.status === "fulfilled"
        ? aiEnqueued.value
        : { error: String(aiEnqueued.reason) },
    aiProcessed,
  });
}

export async function GET(request: NextRequest) {
  return handleMaintenance(request);
}

export async function POST(request: NextRequest) {
  return handleMaintenance(request);
}
