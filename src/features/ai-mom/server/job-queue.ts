import type { Prisma } from "@prisma/client";
import { getPrisma } from "@/lib/db";
import {
  AiConsentRequiredError,
  assertAiConsentGranted,
} from "../lib/mom-schema";
import { resolveCampaignMomTemplate } from "../lib/templates";
import { getAiMomProvider, type AiMomProvider } from "./ai-provider";
import { transcribeRecording } from "./deepgram-service";

export const DEFAULT_MAX_JOB_ATTEMPTS = 3;

/**
 * Exponential backoff: attempt 1 -> 2m, attempt 2 -> 4m, attempt 3 -> 8m.
 */
export function computeBackoffNextRunAt(
  attempts: number,
  now: Date = new Date(),
): Date {
  const safeAttempts = Math.max(1, attempts);
  const delayMs = Math.pow(2, safeAttempts) * 60_000;
  return new Date(now.getTime() + delayMs);
}

export function shouldMarkJobFailed(
  attempts: number,
  maxAttempts: number = DEFAULT_MAX_JOB_ATTEMPTS,
): boolean {
  return attempts >= maxAttempts;
}

export interface RetryOutcome {
  status: "COMPLETED" | "PENDING" | "FAILED";
  attempts: number;
  nextRunAt: Date | null;
  lastError: string | null;
}

/**
 * Pure state-transition engine for an idempotent, retryable AI job.
 */
export async function executeRetryableJobStep(params: {
  currentAttempts: number;
  maxAttempts: number;
  now?: Date;
  runner: () => Promise<void>;
}): Promise<RetryOutcome> {
  const now = params.now ?? new Date();
  const nextAttempts = params.currentAttempts + 1;

  try {
    await params.runner();
    return {
      status: "COMPLETED",
      attempts: nextAttempts,
      nextRunAt: null,
      lastError: null,
    };
  } catch (err) {
    const errorMessage =
      err instanceof Error ? err.message : "Unknown AI job processing error";

    // Never retry consent errors — privacy block is terminal until user grants consent
    if (
      err instanceof AiConsentRequiredError ||
      shouldMarkJobFailed(nextAttempts, params.maxAttempts)
    ) {
      return {
        status: "FAILED",
        attempts: nextAttempts,
        nextRunAt: null,
        lastError: errorMessage,
      };
    }

    return {
      status: "PENDING",
      attempts: nextAttempts,
      nextRunAt: computeBackoffNextRunAt(nextAttempts, now),
      lastError: errorMessage,
    };
  }
}

export interface EnqueueSummary {
  scanned: number;
  enqueued: number;
  skippedNoConsent: number;
  alreadyQueued: number;
}

/**
 * Scans MeetingRecording rows in READY_FOR_TRANSCRIPTION and idempotently
 * creates PENDING AiProcessingJob rows ONLY for bookings with explicit consent.
 */
export async function enqueueReadyRecordings(
  orgId?: string,
): Promise<EnqueueSummary> {
  const prisma = getPrisma();
  const readyRecordings = await prisma.meetingRecording.findMany({
    where: {
      transcriptStatus: "READY_FOR_TRANSCRIPTION",
      ...(orgId ? { orgId } : {}),
    },
    include: {
      booking: {
        select: {
          id: true,
          orgId: true,
          aiConsentGranted: true,
        },
      },
      aiProcessingJobs: {
        where: { jobType: "TRANSCRIBE_AND_SUMMARIZE" },
        select: { id: true },
      },
    },
    take: 50,
  });

  let enqueued = 0;
  let skippedNoConsent = 0;
  let alreadyQueued = 0;

  for (const rec of readyRecordings) {
    if (!rec.booking.aiConsentGranted) {
      skippedNoConsent += 1;
      continue;
    }

    if (rec.aiProcessingJobs.length > 0) {
      alreadyQueued += 1;
      continue;
    }

    await prisma.aiProcessingJob.upsert({
      where: {
        recordingId_jobType: {
          recordingId: rec.id,
          jobType: "TRANSCRIBE_AND_SUMMARIZE",
        },
      },
      update: {},
      create: {
        orgId: rec.orgId,
        bookingId: rec.bookingId,
        recordingId: rec.id,
        jobType: "TRANSCRIBE_AND_SUMMARIZE",
        status: "PENDING",
        maxAttempts: DEFAULT_MAX_JOB_ATTEMPTS,
        nextRunAt: new Date(),
      },
    });
    enqueued += 1;
  }

  return {
    scanned: readyRecordings.length,
    enqueued,
    skippedNoConsent,
    alreadyQueued,
  };
}

/**
 * Idempotently queues a specific recording for transcription + MoM.
 */
export async function enqueueRecordingJob(params: {
  orgId: string;
  bookingId: string;
  recordingId: string;
}) {
  const prisma = getPrisma();
  const booking = await prisma.booking.findFirst({
    where: { id: params.bookingId, orgId: params.orgId },
    select: { id: true, aiConsentGranted: true },
  });

  if (!booking) {
    throw new Error("Booking not found in organization.");
  }

  assertAiConsentGranted(booking.aiConsentGranted, "queuing transcription job");

  return prisma.aiProcessingJob.upsert({
    where: {
      recordingId_jobType: {
        recordingId: params.recordingId,
        jobType: "TRANSCRIBE_AND_SUMMARIZE",
      },
    },
    update: {},
    create: {
      orgId: params.orgId,
      bookingId: params.bookingId,
      recordingId: params.recordingId,
      jobType: "TRANSCRIBE_AND_SUMMARIZE",
      status: "PENDING",
      maxAttempts: DEFAULT_MAX_JOB_ATTEMPTS,
      nextRunAt: new Date(),
    },
  });
}

export interface ProcessPipelineOptions {
  recordingId?: string | null;
  actorUserId?: string | null;
  providerOverride?: AiMomProvider;
  forceRegenerateTranscript?: boolean;
}

/**
 * Executes the full consent-gated transcription -> PII redaction -> Gemini MoM
 * -> Action Items -> Usage Log pipeline for a booking.
 */
export async function processBookingAiPipeline(
  bookingId: string,
  orgId: string,
  options: ProcessPipelineOptions = {},
) {
  const prisma = getPrisma();
  const booking = await prisma.booking.findFirst({
    where: { id: bookingId, orgId },
    include: {
      organization: {
        select: {
          id: true,
          name: true,
          piiRedactionEnabled: true,
          dataRetentionDays: true,
        },
      },
      host: { select: { id: true, name: true, email: true } },
      contact: { select: { id: true, name: true, email: true, company: true } },
      campaign: {
        select: {
          id: true,
          name: true,
          momTemplateType: true,
          momTemplateConfig: true,
        },
      },
      meetingType: { select: { id: true, name: true } },
      recordings: {
        orderBy: { createdAt: "desc" },
        take: 1,
      },
      transcript: true,
    },
  });

  if (!booking) {
    throw new Error("Booking not found.");
  }

  // HARD PRIVACY BOUNDARY: never send audio/transcript to AI without consent
  assertAiConsentGranted(
    booking.aiConsentGranted,
    "transcription and AI MoM generation",
  );

  const recording = options.recordingId
    ? await prisma.meetingRecording.findFirst({
        where: { id: options.recordingId, orgId, bookingId },
      })
    : booking.recordings[0] ?? null;

  const hostName = booking.host.name || booking.host.email;
  const contactName = booking.contact.name;
  const campaignName =
    booking.campaign?.name ?? booking.meetingType?.name ?? null;
  const piiRedactionEnabled = booking.organization.piiRedactionEnabled;

  // 1. Transcribe via Deepgram (or reuse existing transcript unless forced)
  let transcriptRecord = booking.transcript;

  if (!transcriptRecord || options.forceRegenerateTranscript) {
    const dgResult = await transcribeRecording({
      aiConsentGranted: booking.aiConsentGranted,
      hostName,
      contactName,
      contactCompany: booking.contact.company,
      campaignName,
      recordingUrl: recording?.playbackUrl ?? null,
      storageKey: recording?.storageKey ?? null,
      mimeType: recording?.mimeType ?? null,
      durationSec: recording?.durationSec ?? null,
      piiRedactionEnabled,
    });

    transcriptRecord = await prisma.meetingTranscript.upsert({
      where: { bookingId: booking.id },
      update: {
        recordingId: recording?.id ?? null,
        language: dgResult.language,
        provider: dgResult.provider,
        piiRedacted: dgResult.piiRedacted,
        speakerMap: dgResult.speakerMap as Prisma.InputJsonValue,
        segments: dgResult.segments as unknown as Prisma.InputJsonValue,
        fullText: dgResult.fullText,
        durationSec: dgResult.durationSec,
      },
      create: {
        orgId: booking.orgId,
        bookingId: booking.id,
        recordingId: recording?.id ?? null,
        language: dgResult.language,
        provider: dgResult.provider,
        piiRedacted: dgResult.piiRedacted,
        speakerMap: dgResult.speakerMap as Prisma.InputJsonValue,
        segments: dgResult.segments as unknown as Prisma.InputJsonValue,
        fullText: dgResult.fullText,
        durationSec: dgResult.durationSec,
      },
    });

    await prisma.aiUsageLog.create({
      data: {
        orgId: booking.orgId,
        bookingId: booking.id,
        provider: dgResult.provider,
        operation: "transcription",
        audioSeconds: dgResult.durationSec,
        inputTokens: 0,
        outputTokens: 0,
        estimatedCostUsd: dgResult.estimatedCostUsd,
      },
    });
  }

  // 2. Generate structured MoM via swappable AiMomProvider (default Gemini)
  const { preset, config } = resolveCampaignMomTemplate(
    booking.campaign?.momTemplateType,
    booking.campaign?.momTemplateConfig,
  );

  const aiProvider = options.providerOverride ?? getAiMomProvider();
  const momResult = await aiProvider.generateMom({
    aiConsentGranted: booking.aiConsentGranted,
    piiRedactionEnabled,
    transcriptText: transcriptRecord.fullText,
    hostName,
    contactName,
    contactCompany: booking.contact.company,
    campaignName,
    meetingDateIso: booking.startAt.toISOString(),
    templatePreset: preset,
    templateConfig: config,
  });

  const momRecord = await prisma.meetingMom.upsert({
    where: { bookingId: booking.id },
    update: {
      provider: momResult.usage.provider,
      model: momResult.usage.model,
      templateUsed: `${preset} — ${config.label}`,
      summary: momResult.mom.summary,
      keyPoints: momResult.mom.keyPoints as Prisma.InputJsonValue,
      decisions: momResult.mom.decisions as Prisma.InputJsonValue,
      objections: momResult.mom.objections as Prisma.InputJsonValue,
      nextSteps: momResult.mom.nextSteps as Prisma.InputJsonValue,
      salesSignals: momResult.mom.salesSignals as Prisma.InputJsonValue,
    },
    create: {
      orgId: booking.orgId,
      bookingId: booking.id,
      provider: momResult.usage.provider,
      model: momResult.usage.model,
      templateUsed: `${preset} — ${config.label}`,
      summary: momResult.mom.summary,
      keyPoints: momResult.mom.keyPoints as Prisma.InputJsonValue,
      decisions: momResult.mom.decisions as Prisma.InputJsonValue,
      objections: momResult.mom.objections as Prisma.InputJsonValue,
      nextSteps: momResult.mom.nextSteps as Prisma.InputJsonValue,
      salesSignals: momResult.mom.salesSignals as Prisma.InputJsonValue,
    },
  });

  // 3. Populate BookingActionItem rows (replace existing uncompleted generated items or create fresh)
  const existingActionCount = await prisma.bookingActionItem.count({
    where: { bookingId: booking.id, orgId: booking.orgId },
  });

  if (existingActionCount === 0 && momResult.mom.actionItems.length > 0) {
    await prisma.bookingActionItem.createMany({
      data: momResult.mom.actionItems.map((item) => ({
        orgId: booking.orgId,
        bookingId: booking.id,
        title: item.title,
        ownerName: item.owner,
        dueDate: item.dueDate ? new Date(`${item.dueDate}T12:00:00.000Z`) : null,
        completed: false,
      })),
    });
  }

  // 4. Log AI usage & cost
  await prisma.aiUsageLog.create({
    data: {
      orgId: booking.orgId,
      bookingId: booking.id,
      provider: momResult.usage.provider,
      operation: "mom_generation",
      audioSeconds: 0,
      inputTokens: momResult.usage.inputTokens,
      outputTokens: momResult.usage.outputTokens,
      estimatedCostUsd: momResult.usage.estimatedCostUsd,
    },
  });

  if (recording) {
    await prisma.meetingRecording.update({
      where: { id: recording.id },
      data: {
        transcriptStatus: "COMPLETED",
        lastError: null,
      },
    });
  }

  await prisma.auditLog.create({
    data: {
      orgId: booking.orgId,
      actorId: options.actorUserId ?? null,
      action: "ai.mom_generated",
      entity: "Booking",
      entityId: booking.id,
      details: {
        transcriptProvider: transcriptRecord.provider,
        momProvider: momResult.usage.provider,
        momModel: momResult.usage.model,
        piiRedacted: piiRedactionEnabled,
        estimatedCostUsd: momResult.usage.estimatedCostUsd,
      },
    },
  });

  const actionItems = await prisma.bookingActionItem.findMany({
    where: { bookingId: booking.id, orgId: booking.orgId },
    orderBy: { createdAt: "asc" },
  });

  return {
    transcript: transcriptRecord,
    mom: momRecord,
    actionItems,
  };
}

export interface ProcessQueueSummary {
  claimed: number;
  completed: number;
  retried: number;
  failed: number;
}

/**
 * Atomically claims due PENDING AiProcessingJob rows and runs them with retry + backoff.
 */
export async function processPendingAiJobs(
  limit = 5,
  now: Date = new Date(),
): Promise<ProcessQueueSummary> {
  const prisma = getPrisma();
  const dueJobs = await prisma.aiProcessingJob.findMany({
    where: {
      status: "PENDING",
      nextRunAt: { lte: now },
    },
    orderBy: { nextRunAt: "asc" },
    take: limit,
  });

  let claimed = 0;
  let completed = 0;
  let retried = 0;
  let failed = 0;

  for (const job of dueJobs) {
    // Atomic claim prevents duplicate parallel workers from running the same job
    const claimResult = await prisma.aiProcessingJob.updateMany({
      where: {
        id: job.id,
        status: "PENDING",
      },
      data: {
        status: "PROCESSING",
        lockedAt: now,
      },
    });

    if (claimResult.count === 0) {
      continue;
    }

    claimed += 1;

    const outcome = await executeRetryableJobStep({
      currentAttempts: job.attempts,
      maxAttempts: job.maxAttempts,
      now,
      runner: async () => {
        await processBookingAiPipeline(job.bookingId, job.orgId, {
          recordingId: job.recordingId,
        });
      },
    });

    await prisma.aiProcessingJob.update({
      where: { id: job.id },
      data: {
        status: outcome.status,
        attempts: outcome.attempts,
        lockedAt: null,
        completedAt: outcome.status === "COMPLETED" ? new Date() : null,
        nextRunAt: outcome.nextRunAt ?? job.nextRunAt,
        lastError: outcome.lastError,
      },
    });

    if (outcome.status === "COMPLETED") {
      completed += 1;
    } else if (outcome.status === "PENDING") {
      retried += 1;
    } else {
      failed += 1;
      await prisma.meetingRecording
        .update({
          where: { id: job.recordingId },
          data: {
            transcriptStatus: "FAILED",
            lastError: outcome.lastError,
          },
        })
        .catch(() => null);
    }
  }

  return { claimed, completed, retried, failed };
}
