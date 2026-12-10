import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";
import { captureMonitoringException } from "@/lib/monitoring";
import { processDueBookingReminders } from "@/features/reminders/server/reminder-service";
import { syncAllActiveCalendarConnections } from "@/features/calendar/server/calendar-service";
import {
  enqueueReadyRecordings,
  processPendingAiJobs,
} from "@/features/ai-mom/server/job-queue";

async function purgeExpiredRetentionArtifacts(now: Date) {
  const prisma = getPrisma();
  const orgs = await prisma.organization.findMany({
    where: { dataRetentionDays: { gt: 0 } },
    select: { id: true, dataRetentionDays: true },
  });

  let purgedTranscripts = 0;
  let purgedMoms = 0;
  let purgedRecordings = 0;

  for (const org of orgs) {
    const cutoff = new Date(
      now.getTime() - org.dataRetentionDays * 24 * 60 * 60 * 1000,
    );
    const [tRes, mRes, rRes] = await Promise.all([
      prisma.meetingTranscript.deleteMany({
        where: { orgId: org.id, createdAt: { lt: cutoff } },
      }),
      prisma.meetingMom.deleteMany({
        where: { orgId: org.id, createdAt: { lt: cutoff } },
      }),
      prisma.meetingRecording.deleteMany({
        where: { orgId: org.id, createdAt: { lt: cutoff } },
      }),
    ]);
    purgedTranscripts += tRes.count;
    purgedMoms += mRes.count;
    purgedRecordings += rRes.count;
  }

  return {
    orgsChecked: orgs.length,
    purgedTranscripts,
    purgedMoms,
    purgedRecordings,
  };
}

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
 * Runs due booking reminders, Google Calendar sync, consent-gated AI jobs,
 * and per-org data retention cleanup.
 */
async function handleMaintenance(request: NextRequest) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json(
      { error: "Unauthorized cron caller" },
      { status: 401 },
    );
  }

  const now = new Date();
  const [reminders, calendarSync, aiEnqueued, retention] =
    await Promise.allSettled([
      processDueBookingReminders(now),
      syncAllActiveCalendarConnections(),
      enqueueReadyRecordings(),
      purgeExpiredRetentionArtifacts(now),
    ]);
  const aiProcessed = await processPendingAiJobs(5, now).catch(async (err) => {
    await captureMonitoringException(err, { route: "/api/cron/maintenance", step: "ai_jobs" });
    return { error: err instanceof Error ? err.message : "AI jobs failed" };
  });

  for (const [step, res] of [
    ["reminders", reminders],
    ["calendarSync", calendarSync],
    ["aiEnqueued", aiEnqueued],
    ["retention", retention],
  ] as const) {
    if (res.status === "rejected") {
      await captureMonitoringException(res.reason, {
        route: "/api/cron/maintenance",
        step,
      });
    }
  }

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
    retention:
      retention.status === "fulfilled"
        ? retention.value
        : { error: String(retention.reason) },
    aiProcessed,
  });
}

export async function GET(request: NextRequest) {
  return handleMaintenance(request);
}

export async function POST(request: NextRequest) {
  return handleMaintenance(request);
}
