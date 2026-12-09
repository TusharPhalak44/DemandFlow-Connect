import { CampaignMemberRole, MomTemplateType, type Prisma } from "@prisma/client";
import { z } from "zod";
import { getPrisma } from "@/lib/db";
import {
  AuthError,
  requireRole,
  type SessionLike,
} from "@/features/auth/server/permissions";
import {
  assertActorCanAccessBooking,
  assertActorCanReadMom,
  buildRoleBookingWhere,
} from "@/features/auth/server/rbac-scope";
import type { AppRole } from "@/features/auth/lib/roles";

const ALL_AUTHENTICATED_ROLES: readonly AppRole[] = [
  "ADMIN",
  "CAMPAIGN_MANAGER",
  "REP",
  "AGENT",
  "CLIENT_VIEWER",
];

export class NotesServiceError extends Error {
  public readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = "NotesServiceError";
  }
}
import { formatRecipientMeetingTime } from "@/features/reminders/lib/reminder-timing";
import { sendBookingMomEmails } from "@/features/emails/server/mailer";
import { createNotificationsForUsers } from "@/features/notifications/server/notification-service";
import { resolveRoomCaller } from "@/features/rooms/server/room-service";
import {
  assertAiConsentGranted,
  SalesSignalsSchema,
  type MomExportDocument,
  type SalesSignals,
  type TranscriptSegment,
} from "../lib/mom-schema";
import { resolveCampaignMomTemplate } from "../lib/templates";
import { getAiMomProvider } from "./ai-provider";
import { processBookingAiPipeline } from "./job-queue";

export class HostOnlyLiveAssistError extends Error {
  public readonly statusCode = 403;
  constructor() {
    super("Live AI Assist is strictly host-only and unavailable to guests.");
    this.name = "HostOnlyLiveAssistError";
  }
}

export function assertHostOnlyLiveAssist(role: "HOST" | "GUEST"): void {
  if (role !== "HOST") {
    throw new HostOnlyLiveAssistError();
  }
}

const UpdateMomSchema = z.object({
  summary: z.string().min(5).max(4000),
  keyPoints: z.array(z.string().min(1)).max(25),
  decisions: z.array(z.string().min(1)).max(25),
  objections: z.array(z.string().min(1)).max(25),
  nextSteps: z.array(z.string().min(1)).max(25),
  salesSignals: SalesSignalsSchema,
});

const CreateActionItemSchema = z.object({
  title: z.string().min(1).max(300),
  ownerName: z.string().min(1).max(120),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
});

const UpdateActionItemSchema = z.object({
  title: z.string().min(1).max(300).optional(),
  ownerName: z.string().min(1).max(120).optional(),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  completed: z.boolean().optional(),
});

const PrivacySettingsSchema = z.object({
  dataRetentionDays: z.number().int().min(7).max(3650),
  piiRedactionEnabled: z.boolean(),
});

const CampaignMomTemplateSchema = z.object({
  momTemplateType: z.enum(["DISCOVERY", "DEMO", "EXECUTIVE", "CUSTOM"]),
  label: z.string().min(2).max(100),
  focusAreas: z.array(z.string().min(1).max(200)).min(1).max(10),
  customInstructions: z.string().min(5).max(1500),
});

async function loadAuthorizedBookingForNotes(
  session: SessionLike | null,
  bookingId: string,
  requireWrite = false,
) {
  const actor = requireRole(session, ALL_AUTHENTICATED_ROLES);
  if (requireWrite && actor.role === "CLIENT_VIEWER") {
    throw new AuthError(403, "Client viewers have read-only access to meeting notes.");
  }

  const prisma = getPrisma();
  const booking = await prisma.booking.findFirst({
    where: { id: bookingId, orgId: actor.orgId },
    include: {
      organization: {
        select: {
          id: true,
          name: true,
          dataRetentionDays: true,
          piiRedactionEnabled: true,
          defaultTimezone: true,
        },
      },
      campaign: {
        select: {
          id: true,
          code: true,
          name: true,
          momTemplateType: true,
          momTemplateConfig: true,
          client: { select: { id: true, name: true, managerId: true } },
        },
      },
      meetingType: {
        select: { id: true, name: true },
      },
      host: {
        select: { id: true, name: true, email: true, timezone: true },
      },
      contact: {
        select: { id: true, name: true, email: true, company: true },
      },
      recordings: {
        orderBy: { createdAt: "desc" },
        take: 1,
      },
      transcript: true,
      mom: true,
      actionItems: {
        orderBy: { createdAt: "asc" },
      },
      aiUsageLogs: {
        orderBy: { createdAt: "desc" },
      },
      aiProcessingJobs: {
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
  });

  if (!booking) {
    throw new NotesServiceError(404, "Booking not found.");
  }

  let assignedClientId: string | null = null;
  let agentCampaignIds: string[] = [];

  if (actor.role === "CLIENT_VIEWER") {
    const u = await prisma.user.findUnique({
      where: { id: actor.id },
      select: { clientId: true },
    });
    assignedClientId = u?.clientId ?? null;
  } else if (actor.role === "AGENT") {
    const memberships = await prisma.campaignMember.findMany({
      where: {
        orgId: actor.orgId,
        userId: actor.id,
        memberRole: CampaignMemberRole.AGENT,
      },
      select: { campaignId: true },
    });
    agentCampaignIds = memberships.map((m) => m.campaignId);
  }

  assertActorCanAccessBooking(
    { actor, assignedClientId, agentCampaignIds },
    {
      orgId: booking.orgId,
      hostUserId: booking.hostUserId,
      bookedByUserId: booking.bookedByUserId,
      campaignId: booking.campaignId,
      clientId: booking.campaign?.client.id ?? null,
      clientManagerId: booking.campaign?.client.managerId ?? null,
    },
  );

  return { actor, booking };
}

function serializeStringArray(val: unknown): string[] {
  if (!Array.isArray(val)) return [];
  return val.filter((v): v is string => typeof v === "string");
}

function serializeSalesSignals(val: unknown): SalesSignals {
  const parsed = SalesSignalsSchema.safeParse(val);
  if (parsed.success) return parsed.data;
  return {
    budget: "Unknown",
    timeline: "Unknown",
    decisionMaker: "Unknown",
    sentiment: "NEUTRAL",
  };
}

function serializeSegments(val: unknown): TranscriptSegment[] {
  if (!Array.isArray(val)) return [];
  return val.filter(
    (s): s is TranscriptSegment =>
      Boolean(s) &&
      typeof s === "object" &&
      typeof (s as Record<string, unknown>).text === "string",
  );
}

export async function getBookingNotesBundle(
  session: SessionLike | null,
  bookingId: string,
) {
  const { actor, booking } = await loadAuthorizedBookingForNotes(
    session,
    bookingId,
    false,
  );
  const isClientViewer = actor.role === "CLIENT_VIEWER";

  const totalCostUsd = Number(
    booking.aiUsageLogs
      .reduce((acc, log) => acc + log.estimatedCostUsd, 0)
      .toFixed(6),
  );
  const totalAudioSec = booking.aiUsageLogs.reduce(
    (acc, log) => acc + log.audioSeconds,
    0,
  );
  const totalTokens = booking.aiUsageLogs.reduce(
    (acc, log) => acc + log.inputTokens + log.outputTokens,
    0,
  );

  const latestRec = booking.recordings[0] ?? null;
  const latestJob = booking.aiProcessingJobs[0] ?? null;
  const visibleMom =
    booking.mom && (!isClientViewer || Boolean(booking.mom.approvedAt))
      ? booking.mom
      : null;

  return {
    bookingId: booking.id,
    aiConsentGranted: booking.aiConsentGranted,
    aiConsentGrantedAt: booking.aiConsentGrantedAt?.toISOString() ?? null,
    piiRedactionEnabled: booking.organization.piiRedactionEnabled,
    dataRetentionDays: booking.organization.dataRetentionDays,
    templatePreset: booking.campaign?.momTemplateType ?? "DISCOVERY",
    recording:
      !isClientViewer && latestRec
        ? {
            id: latestRec.id,
            status: latestRec.status,
            storageProvider: latestRec.storageProvider,
            mimeType: latestRec.mimeType,
            durationSec: latestRec.durationSec,
            transcriptStatus: latestRec.transcriptStatus,
            downloadUrl: `/api/recordings/${latestRec.id}/download`,
          }
        : null,
    latestJob:
      !isClientViewer && latestJob
        ? {
            id: latestJob.id,
            status: latestJob.status,
            attempts: latestJob.attempts,
            maxAttempts: latestJob.maxAttempts,
            lastError: latestJob.lastError,
            updatedAt: latestJob.updatedAt.toISOString(),
          }
        : null,
    transcript:
      !isClientViewer && booking.transcript
        ? {
            id: booking.transcript.id,
            language: booking.transcript.language,
            provider: booking.transcript.provider,
            piiRedacted: booking.transcript.piiRedacted,
            speakerMap: booking.transcript.speakerMap as Record<string, string>,
            segments: serializeSegments(booking.transcript.segments),
            fullText: booking.transcript.fullText,
            durationSec: booking.transcript.durationSec,
            updatedAt: booking.transcript.updatedAt.toISOString(),
          }
        : null,
    mom: visibleMom
      ? {
          id: visibleMom.id,
          provider: visibleMom.provider,
          model: visibleMom.model,
          templateUsed: visibleMom.templateUsed,
          summary: visibleMom.summary,
          keyPoints: serializeStringArray(visibleMom.keyPoints),
          decisions: serializeStringArray(visibleMom.decisions),
          objections: isClientViewer
            ? []
            : serializeStringArray(visibleMom.objections),
          nextSteps: serializeStringArray(visibleMom.nextSteps),
          salesSignals: isClientViewer
            ? {
                budget: "Internal",
                timeline: "Internal",
                decisionMaker: "Internal",
                sentiment: "NEUTRAL" as const,
              }
            : serializeSalesSignals(visibleMom.salesSignals),
          approvedAt: visibleMom.approvedAt?.toISOString() ?? null,
          emailedAt: visibleMom.emailedAt?.toISOString() ?? null,
          updatedAt: visibleMom.updatedAt.toISOString(),
        }
      : null,
    actionItems:
      isClientViewer && !visibleMom
        ? []
        : booking.actionItems.map((item) => ({
            id: item.id,
            title: item.title,
            ownerName: item.ownerName,
            dueDate: item.dueDate ? item.dueDate.toISOString().slice(0, 10) : null,
            completed: item.completed,
            completedAt: item.completedAt?.toISOString() ?? null,
          })),
    usage: isClientViewer
      ? { totalCostUsd: 0, totalAudioSec: 0, totalTokens: 0, logs: [] }
      : {
          totalCostUsd,
          totalAudioSec,
          totalTokens,
          logs: booking.aiUsageLogs.map((log) => ({
            id: log.id,
            provider: log.provider,
            operation: log.operation,
            audioSeconds: log.audioSeconds,
            inputTokens: log.inputTokens,
            outputTokens: log.outputTokens,
            estimatedCostUsd: log.estimatedCostUsd,
            createdAt: log.createdAt.toISOString(),
          })),
        },
  };
}

export async function setBookingAiConsent(
  session: SessionLike | null,
  bookingId: string,
  granted: boolean,
) {
  const { actor, booking } = await loadAuthorizedBookingForNotes(
    session,
    bookingId,
    true,
  );
  const prisma = getPrisma();

  const updated = await prisma.booking.update({
    where: { id: booking.id },
    data: {
      aiConsentGranted: granted,
      aiConsentGrantedAt: granted ? new Date() : null,
      aiConsentGrantedByUserId: granted ? actor.id : null,
    },
    select: {
      id: true,
      aiConsentGranted: true,
      aiConsentGrantedAt: true,
    },
  });

  await prisma.auditLog.create({
    data: {
      orgId: actor.orgId,
      actorId: actor.id,
      action: granted ? "ai.consent_granted" : "ai.consent_revoked",
      entity: "Booking",
      entityId: booking.id,
      details: { granted },
    },
  });

  return {
    bookingId: updated.id,
    aiConsentGranted: updated.aiConsentGranted,
    aiConsentGrantedAt: updated.aiConsentGrantedAt?.toISOString() ?? null,
  };
}

export async function generateBookingNotesForActor(
  session: SessionLike | null,
  bookingId: string,
  options?: { forceRegenerateTranscript?: boolean },
) {
  const { actor, booking } = await loadAuthorizedBookingForNotes(
    session,
    bookingId,
    true,
  );

  // Hard privacy check before running Deepgram / Gemini
  assertAiConsentGranted(
    booking.aiConsentGranted,
    "generating transcript and AI MoM",
  );

  await processBookingAiPipeline(booking.id, actor.orgId, {
    actorUserId: actor.id,
    forceRegenerateTranscript: options?.forceRegenerateTranscript,
  });

  return getBookingNotesBundle(session, booking.id);
}

export async function updateBookingMomForActor(
  session: SessionLike | null,
  bookingId: string,
  rawBody: unknown,
) {
  const { actor, booking } = await loadAuthorizedBookingForNotes(
    session,
    bookingId,
    true,
  );
  const parsed = UpdateMomSchema.parse(rawBody);
  const prisma = getPrisma();

  await prisma.meetingMom.upsert({
    where: { bookingId: booking.id },
    update: {
      summary: parsed.summary,
      keyPoints: parsed.keyPoints as Prisma.InputJsonValue,
      decisions: parsed.decisions as Prisma.InputJsonValue,
      objections: parsed.objections as Prisma.InputJsonValue,
      nextSteps: parsed.nextSteps as Prisma.InputJsonValue,
      salesSignals: parsed.salesSignals as Prisma.InputJsonValue,
    },
    create: {
      orgId: actor.orgId,
      bookingId: booking.id,
      provider: "manual",
      model: "human-edited",
      templateUsed: booking.campaign?.momTemplateType ?? "DISCOVERY",
      summary: parsed.summary,
      keyPoints: parsed.keyPoints as Prisma.InputJsonValue,
      decisions: parsed.decisions as Prisma.InputJsonValue,
      objections: parsed.objections as Prisma.InputJsonValue,
      nextSteps: parsed.nextSteps as Prisma.InputJsonValue,
      salesSignals: parsed.salesSignals as Prisma.InputJsonValue,
    },
  });

  await prisma.auditLog.create({
    data: {
      orgId: actor.orgId,
      actorId: actor.id,
      action: "ai.mom_edited",
      entity: "Booking",
      entityId: booking.id,
      details: { editedBy: actor.email },
    },
  });

  return getBookingNotesBundle(session, booking.id);
}

export async function createActionItemForBooking(
  session: SessionLike | null,
  bookingId: string,
  rawBody: unknown,
) {
  const { actor, booking } = await loadAuthorizedBookingForNotes(
    session,
    bookingId,
    true,
  );
  const parsed = CreateActionItemSchema.parse(rawBody);
  const prisma = getPrisma();

  const created = await prisma.bookingActionItem.create({
    data: {
      orgId: actor.orgId,
      bookingId: booking.id,
      title: parsed.title.trim(),
      ownerName: parsed.ownerName.trim(),
      dueDate: parsed.dueDate
        ? new Date(`${parsed.dueDate}T12:00:00.000Z`)
        : null,
    },
  });

  return {
    id: created.id,
    title: created.title,
    ownerName: created.ownerName,
    dueDate: created.dueDate ? created.dueDate.toISOString().slice(0, 10) : null,
    completed: created.completed,
    completedAt: created.completedAt?.toISOString() ?? null,
  };
}

export async function updateActionItemForBooking(
  session: SessionLike | null,
  bookingId: string,
  itemId: string,
  rawBody: unknown,
) {
  const { actor, booking } = await loadAuthorizedBookingForNotes(
    session,
    bookingId,
    true,
  );
  const parsed = UpdateActionItemSchema.parse(rawBody);
  const prisma = getPrisma();

  const existing = await prisma.bookingActionItem.findFirst({
    where: { id: itemId, bookingId: booking.id, orgId: actor.orgId },
  });
  if (!existing) {
    throw new NotesServiceError(404, "Action item not found.");
  }

  const updated = await prisma.bookingActionItem.update({
    where: { id: existing.id },
    data: {
      ...(parsed.title !== undefined ? { title: parsed.title.trim() } : {}),
      ...(parsed.ownerName !== undefined
        ? { ownerName: parsed.ownerName.trim() }
        : {}),
      ...(parsed.dueDate !== undefined
        ? {
            dueDate: parsed.dueDate
              ? new Date(`${parsed.dueDate}T12:00:00.000Z`)
              : null,
          }
        : {}),
      ...(parsed.completed !== undefined
        ? {
            completed: parsed.completed,
            completedAt: parsed.completed ? new Date() : null,
          }
        : {}),
    },
  });

  return {
    id: updated.id,
    title: updated.title,
    ownerName: updated.ownerName,
    dueDate: updated.dueDate ? updated.dueDate.toISOString().slice(0, 10) : null,
    completed: updated.completed,
    completedAt: updated.completedAt?.toISOString() ?? null,
  };
}

export async function deleteActionItemForBooking(
  session: SessionLike | null,
  bookingId: string,
  itemId: string,
) {
  const { actor, booking } = await loadAuthorizedBookingForNotes(
    session,
    bookingId,
    true,
  );
  const prisma = getPrisma();
  const res = await prisma.bookingActionItem.deleteMany({
    where: { id: itemId, bookingId: booking.id, orgId: actor.orgId },
  });
  if (res.count === 0) {
    throw new NotesServiceError(404, "Action item not found.");
  }
  return { deleted: true };
}

export async function buildMomExportDocumentForActor(
  session: SessionLike | null,
  bookingId: string,
): Promise<MomExportDocument> {
  const { actor, booking } = await loadAuthorizedBookingForNotes(
    session,
    bookingId,
    false,
  );
  if (!booking.mom) {
    throw new NotesServiceError(404, "No Minutes of Meeting generated for this booking yet.");
  }
  assertActorCanReadMom(actor.role, booking.mom.approvedAt);
  const isClientViewer = actor.role === "CLIENT_VIEWER";

  const tz = booking.host.timezone || booking.organization.defaultTimezone;
  const fmt = formatRecipientMeetingTime(booking.startAt, booking.endAt, tz);
  const meetingTitle = booking.campaign
    ? `${booking.campaign.code} · ${booking.campaign.name} — ${booking.contact.name}`
    : `${booking.meetingType?.name ?? "Meeting"} — ${booking.contact.name}`;

  return {
    orgName: booking.organization.name,
    meetingTitle,
    meetingDateLabel: `${fmt.dateLabel} · ${fmt.timeRangeLabel} ${fmt.tzShort}`,
    hostName: booking.host.name ?? booking.host.email,
    contactName: booking.contact.name,
    contactCompany: booking.contact.company,
    campaignName: booking.campaign?.name ?? booking.meetingType?.name ?? null,
    templateUsed: booking.mom.templateUsed,
    summary: booking.mom.summary,
    keyPoints: serializeStringArray(booking.mom.keyPoints),
    decisions: serializeStringArray(booking.mom.decisions),
    objections: isClientViewer
      ? []
      : serializeStringArray(booking.mom.objections),
    nextSteps: serializeStringArray(booking.mom.nextSteps),
    salesSignals: isClientViewer
      ? {
          budget: "Internal",
          timeline: "Internal",
          decisionMaker: "Internal",
          sentiment: "NEUTRAL",
        }
      : serializeSalesSignals(booking.mom.salesSignals),
    actionItems: booking.actionItems.map((item) => ({
      title: item.title,
      ownerName: item.ownerName,
      dueDate: item.dueDate ? item.dueDate.toISOString().slice(0, 10) : null,
      completed: item.completed,
    })),
  };
}

export async function approveAndEmailBookingMom(
  session: SessionLike | null,
  bookingId: string,
) {
  const { actor, booking } = await loadAuthorizedBookingForNotes(
    session,
    bookingId,
    true,
  );
  if (!booking.mom) {
    throw new NotesServiceError(400, "Generate or save Minutes of Meeting before sending.");
  }

  const tz = booking.host.timezone || booking.organization.defaultTimezone;
  const fmt = formatRecipientMeetingTime(booking.startAt, booking.endAt, tz);
  const meetingTitle = booking.campaign
    ? `${booking.campaign.code} · ${booking.campaign.name}`
    : booking.meetingType?.name ?? `Meeting with ${booking.contact.name}`;

  const deliveryResults = await sendBookingMomEmails({
    bookingId: booking.id,
    meetingTitle,
    meetingDateLabel: `${fmt.dateLabel} · ${fmt.timeRangeLabel} ${fmt.tzShort}`,
    hostName: booking.host.name ?? booking.host.email,
    hostEmail: booking.host.email,
    contactName: booking.contact.name,
    contactEmail: booking.contact.email,
    summary: booking.mom.summary,
    keyPoints: serializeStringArray(booking.mom.keyPoints),
    decisions: serializeStringArray(booking.mom.decisions),
    nextSteps: serializeStringArray(booking.mom.nextSteps),
    actionItems: booking.actionItems.map((a) => ({
      title: a.title,
      ownerName: a.ownerName,
      dueDate: a.dueDate ? a.dueDate.toISOString().slice(0, 10) : null,
      completed: a.completed,
    })),
  });

  const prisma = getPrisma();
  const now = new Date();
  const emailDelivered = deliveryResults.some((r) => r.mode === "resend");

  await prisma.meetingMom.update({
    where: { id: booking.mom.id },
    data: {
      approvedAt: now,
      approvedByUserId: actor.id,
      ...(emailDelivered ? { emailedAt: now } : {}),
    },
  });

  await prisma.auditLog.create({
    data: {
      orgId: actor.orgId,
      actorId: actor.id,
      action: emailDelivered ? "mom.approved_and_sent" : "mom.approved",
      entity: "Booking",
      entityId: booking.id,
      details: {
        recipients: [booking.contact.email, booking.host.email],
        deliveryModes: deliveryResults.map((r) => r.mode),
        emailDelivered,
      },
    },
  });

  await createNotificationsForUsers({
    orgId: actor.orgId,
    userIds: [booking.hostUserId, actor.id],
    type: "MOM_APPROVED",
    title: `MoM approved: ${meetingTitle}`,
    body: emailDelivered
      ? `Approved Minutes of Meeting emailed to ${booking.contact.name}.`
      : `Minutes of Meeting approved for ${booking.contact.name} (email delivery paused until Resend is configured).`,
    href: "/follow-ups",
  }).catch(() => null);

  return {
    approvedAt: now.toISOString(),
    emailedAt: emailDelivered ? now.toISOString() : null,
    emailDelivered,
    notice: emailDelivered
      ? null
      : "MoM approved and published to the Client Portal. Email delivery is paused until Resend is configured.",
    delivery: deliveryResults,
  };
}

/**
 * Host-only Live AI Assist inside /room/[bookingId].
 * Strictly rejects guests (403) and blocks when AI consent is false (403).
 */
export async function generateHostLiveAiAssist(params: {
  bookingId: string;
  session: SessionLike | null;
  guestToken?: string | null;
  recentLines: string[];
}) {
  const caller = await resolveRoomCaller({
    bookingId: params.bookingId,
    session: params.session,
    guestToken: params.guestToken,
  });

  assertHostOnlyLiveAssist(caller.role);

  const prisma = getPrisma();
  const booking = await prisma.booking.findFirst({
    where: { id: caller.booking.id, orgId: caller.booking.orgId },
    include: {
      organization: {
        select: { piiRedactionEnabled: true },
      },
      campaign: {
        select: {
          name: true,
          momTemplateType: true,
          momTemplateConfig: true,
        },
      },
      meetingType: { select: { name: true } },
      host: { select: { name: true, email: true } },
      contact: { select: { name: true, company: true } },
    },
  });

  if (!booking) {
    throw new NotesServiceError(404, "Booking not found.");
  }

  assertAiConsentGranted(booking.aiConsentGranted, "Live AI Assist");

  const { preset, config } = resolveCampaignMomTemplate(
    booking.campaign?.momTemplateType,
    booking.campaign?.momTemplateConfig,
  );

  const provider = getAiMomProvider();
  const result = await provider.generateLiveAssist({
    aiConsentGranted: booking.aiConsentGranted,
    piiRedactionEnabled: booking.organization.piiRedactionEnabled,
    recentLines: params.recentLines.slice(-40),
    hostName: booking.host.name ?? booking.host.email,
    contactName: booking.contact.name,
    contactCompany: booking.contact.company,
    campaignName: booking.campaign?.name ?? booking.meetingType?.name ?? null,
    templatePreset: preset,
    templateConfig: config,
  });

  await prisma.aiUsageLog.create({
    data: {
      orgId: booking.orgId,
      bookingId: booking.id,
      provider: result.usage.provider,
      operation: "live_assist",
      audioSeconds: 0,
      inputTokens: result.usage.inputTokens,
      outputTokens: result.usage.outputTokens,
      estimatedCostUsd: result.usage.estimatedCostUsd,
    },
  });

  return result;
}

export async function updateCampaignMomTemplateForActor(
  session: SessionLike | null,
  campaignId: string,
  rawBody: unknown,
) {
  const actor = requireRole(session, ["ADMIN", "CAMPAIGN_MANAGER"]);
  const parsed = CampaignMomTemplateSchema.parse(rawBody);
  const prisma = getPrisma();

  const campaign = await prisma.campaign.findFirst({
    where: { id: campaignId, orgId: actor.orgId },
    include: { client: { select: { managerId: true } } },
  });

  if (!campaign) {
    throw new NotesServiceError(404, "Campaign not found.");
  }

  if (
    actor.role === "CAMPAIGN_MANAGER" &&
    campaign.client.managerId !== actor.id
  ) {
    throw new AuthError(
      403,
      "Campaign managers can only edit MoM templates for their assigned clients.",
    );
  }

  const config = {
    label: parsed.label.trim(),
    focusAreas: parsed.focusAreas.map((f) => f.trim()),
    customInstructions: parsed.customInstructions.trim(),
  };

  const updated = await prisma.campaign.update({
    where: { id: campaign.id },
    data: {
      momTemplateType: parsed.momTemplateType as MomTemplateType,
      momTemplateConfig: config as Prisma.InputJsonValue,
    },
    select: {
      id: true,
      momTemplateType: true,
      momTemplateConfig: true,
    },
  });

  await prisma.auditLog.create({
    data: {
      orgId: actor.orgId,
      actorId: actor.id,
      action: "campaign.mom_template_updated",
      entity: "Campaign",
      entityId: campaign.id,
      details: { momTemplateType: updated.momTemplateType, label: config.label },
    },
  });

  return updated;
}

export async function getOrgPrivacyAndAiUsage(session: SessionLike | null) {
  const actor = requireRole(session, ["ADMIN"]);
  const prisma = getPrisma();

  const [org, usageLogs] = await Promise.all([
    prisma.organization.findUnique({
      where: { id: actor.orgId },
      select: {
        id: true,
        name: true,
        dataRetentionDays: true,
        piiRedactionEnabled: true,
      },
    }),
    prisma.aiUsageLog.findMany({
      where: { orgId: actor.orgId },
      orderBy: { createdAt: "desc" },
      take: 200,
    }),
  ]);

  if (!org) {
    throw new NotesServiceError(404, "Organization not found.");
  }

  let totalCostUsd = 0;
  let totalAudioSeconds = 0;
  let totalTokens = 0;
  const byProvider: Record<
    string,
    { calls: number; costUsd: number; audioSeconds: number; tokens: number }
  > = {};

  for (const log of usageLogs) {
    totalCostUsd += log.estimatedCostUsd;
    totalAudioSeconds += log.audioSeconds;
    const tokens = log.inputTokens + log.outputTokens;
    totalTokens += tokens;

    const bucket = byProvider[log.provider] ?? {
      calls: 0,
      costUsd: 0,
      audioSeconds: 0,
      tokens: 0,
    };
    bucket.calls += 1;
    bucket.costUsd = Number((bucket.costUsd + log.estimatedCostUsd).toFixed(6));
    bucket.audioSeconds += log.audioSeconds;
    bucket.tokens += tokens;
    byProvider[log.provider] = bucket;
  }

  return {
    dataRetentionDays: org.dataRetentionDays,
    piiRedactionEnabled: org.piiRedactionEnabled,
    deepgramConfigured: Boolean(process.env.DEEPGRAM_API_KEY?.trim()),
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    activeMomProvider: (process.env.AI_MOM_PROVIDER || "gemini").toLowerCase(),
    usageSummary: {
      totalCalls: usageLogs.length,
      totalCostUsd: Number(totalCostUsd.toFixed(6)),
      totalAudioSeconds,
      totalTokens,
      byProvider,
    },
  };
}

export async function updateOrgPrivacySettings(
  session: SessionLike | null,
  rawBody: unknown,
) {
  const actor = requireRole(session, ["ADMIN"]);
  const parsed = PrivacySettingsSchema.parse(rawBody);
  const prisma = getPrisma();

  const updated = await prisma.organization.update({
    where: { id: actor.orgId },
    data: {
      dataRetentionDays: parsed.dataRetentionDays,
      piiRedactionEnabled: parsed.piiRedactionEnabled,
    },
    select: {
      dataRetentionDays: true,
      piiRedactionEnabled: true,
    },
  });

  await prisma.auditLog.create({
    data: {
      orgId: actor.orgId,
      actorId: actor.id,
      action: "org.privacy_updated",
      entity: "Organization",
      entityId: actor.orgId,
      details: updated,
    },
  });

  return updated;
}

export async function listOrgActionItemsForActor(session: SessionLike | null) {
  const actor = requireRole(session, ALL_AUTHENTICATED_ROLES);
  const prisma = getPrisma();

  let assignedClientId: string | null = null;
  let agentCampaignIds: string[] = [];

  if (actor.role === "CLIENT_VIEWER") {
    const u = await prisma.user.findUnique({
      where: { id: actor.id },
      select: { clientId: true },
    });
    assignedClientId = u?.clientId ?? null;
  } else if (actor.role === "AGENT") {
    const memberships = await prisma.campaignMember.findMany({
      where: {
        orgId: actor.orgId,
        userId: actor.id,
        memberRole: CampaignMemberRole.AGENT,
      },
      select: { campaignId: true },
    });
    agentCampaignIds = memberships.map((m) => m.campaignId);
  }

  const baseScope = buildRoleBookingWhere({
    actor,
    assignedClientId,
    agentCampaignIds,
  });

  const bookingScope: Prisma.BookingWhereInput =
    actor.role === "CLIENT_VIEWER"
      ? {
          AND: [
            baseScope,
            { mom: { approvedAt: { not: null } } },
          ],
        }
      : baseScope;

  const items = await prisma.bookingActionItem.findMany({
    where: {
      orgId: actor.orgId,
      booking: bookingScope,
    },
    include: {
      booking: {
        select: {
          id: true,
          startAt: true,
          contact: { select: { name: true, company: true } },
          host: { select: { name: true, email: true } },
          campaign: { select: { code: true, name: true } },
          meetingType: { select: { name: true } },
          mom: { select: { approvedAt: true, emailedAt: true } },
        },
      },
    },
    orderBy: [{ completed: "asc" }, { dueDate: "asc" }, { createdAt: "desc" }],
    take: 100,
  });

  return items.map((item) => ({
    id: item.id,
    bookingId: item.bookingId,
    title: item.title,
    ownerName: item.ownerName,
    dueDate: item.dueDate ? item.dueDate.toISOString().slice(0, 10) : null,
    completed: item.completed,
    completedAt: item.completedAt?.toISOString() ?? null,
    meetingLabel: item.booking.campaign
      ? `${item.booking.campaign.code} · ${item.booking.campaign.name}`
      : item.booking.meetingType?.name ?? "Direct Meeting",
    contactName: item.booking.contact.name,
    contactCompany: item.booking.contact.company,
    hostName: item.booking.host.name ?? item.booking.host.email,
    meetingDateIso: item.booking.startAt.toISOString(),
    momApproved: Boolean(item.booking.mom?.approvedAt),
    momEmailed: Boolean(item.booking.mom?.emailedAt),
  }));
}
