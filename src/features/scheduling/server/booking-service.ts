import crypto from "node:crypto";
import { addDays, subDays } from "date-fns";
import { BookingStatus } from "@prisma/client";
import { getPrisma } from "@/lib/db";
import {
  AuthError,
  requireRole,
  type SessionActor,
  type SessionLike,
} from "@/features/auth/server/permissions";
import {
  DEFAULT_WORKING_HOURS,
} from "@/features/campaigns/server/campaign-service";
import type { WorkingHoursMap } from "@/features/campaigns/lib/schemas";
import {
  createGoogleBookingEvent,
  getBusyForReps,
  recheckRepFreeBusyLive,
} from "@/features/calendar/server/calendar-service";
import { sendBookingConfirmationEmails } from "@/features/emails/server/mailer";
import { scheduleRemindersForBooking } from "@/features/reminders/server/reminder-service";
import { createNotificationsForUsers } from "@/features/notifications/server/notification-service";
import {
  buildBookingManageUrl,
  createBookingManageToken,
} from "@/features/bookings/lib/manage-token";
import {
  computeSlots,
  pickAssignedRep,
  type ComputedSlotDay,
  type SlotEngineRep,
} from "@/features/scheduling/lib/compute-slots";
import {
  confirmBookingSchema,
  createSlotHoldSchema,
  type ConfirmBookingInput,
  type CreateSlotHoldInput,
} from "@/features/scheduling/lib/schemas";

const HOLD_TTL_MS = 5 * 60 * 1000; // 5 minutes

export interface LiveBookingDeskRep {
  id: string;
  name: string;
  email: string;
  timezone: string;
  avatarColor: number;
  weight: number;
  weeklyBookingsCount: number;
  calendarStatus: "CONNECTED" | "REVOKED" | "NOT_CONNECTED";
}

export interface LiveBookingDeskData {
  campaign: {
    id: string;
    code: string;
    name: string;
    bookingSlug: string;
    colorId: number;
    clientCode: string;
    clientName: string;
    durationMin: number;
    bufferBefore: number;
    bufferAfter: number;
    timezone: string;
    assignmentMode: "ROUND_ROBIN" | "LEAST_BOOKED" | "AGENT_PICKS";
  };
  viewerTimezone: string;
  agentName: string;
  agentRole: string;
  reps: LiveBookingDeskRep[];
  revokedRepNames: string[];
  days: ComputedSlotDay[];
  intakeFields: {
    id: string;
    label: string;
    type: string;
    required: boolean;
    options: string[];
  }[];
}

async function loadAuthorizedCampaignForBooking(
  session: SessionLike | null,
  bookingSlug: string,
): Promise<{
  actor: SessionActor;
  campaign: NonNullable<Awaited<ReturnType<typeof fetchCampaignRecord>>>;
}> {
  const actor = requireRole(session, ["ADMIN", "CAMPAIGN_MANAGER", "REP", "AGENT"]);
  const campaign = await fetchCampaignRecord(actor.orgId, bookingSlug);
  if (!campaign) {
    throw new AuthError(403, "Campaign not found or outside your organization.");
  }

  if (actor.role === "AGENT") {
    const isAssigned = campaign.members.some(
      (m) => m.userId === actor.id && m.memberRole === "AGENT",
    );
    if (!isAssigned) {
      throw new AuthError(403, "Forbidden: you are not assigned as an agent on this campaign.");
    }
  }

  return { actor, campaign };
}

async function fetchCampaignRecord(orgId: string, bookingSlug: string) {
  const prisma = getPrisma();
  return prisma.campaign.findFirst({
    where: { orgId, bookingSlug, archivedAt: null },
    include: {
      client: { select: { id: true, code: true, name: true, archivedAt: true } },
      rules: true,
      members: {
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              timezone: true,
              avatarColor: true,
            },
          },
        },
      },
      intakeFields: { orderBy: { order: "asc" } },
    },
  });
}

export async function getLiveCampaignBookingDesk(
  session: SessionLike | null,
  bookingSlug: string,
  viewerTimezone?: string,
): Promise<LiveBookingDeskData> {
  const { actor, campaign } = await loadAuthorizedCampaignForBooking(session, bookingSlug);
  const prisma = getPrisma();
  const now = new Date();

  const rules = {
    durationMin: campaign.rules?.durationMin ?? 30,
    bufferBefore: campaign.rules?.bufferBefore ?? 10,
    bufferAfter: campaign.rules?.bufferAfter ?? 10,
    minNoticeMin: campaign.rules?.minNoticeMin ?? 240,
    maxDaysAhead: campaign.rules?.maxDaysAhead ?? 14,
    dailyCapPerRep: campaign.rules?.dailyCapPerRep ?? 8,
    workingHours:
      (campaign.rules?.workingHours as WorkingHoursMap | null) ?? DEFAULT_WORKING_HOURS,
    timezone: campaign.rules?.timezone ?? "Asia/Kolkata",
    blackoutDates: (campaign.rules?.blackoutDates as string[] | null) ?? [],
    assignmentMode: campaign.rules?.assignmentMode ?? "AGENT_PICKS",
  };

  const repMembers = campaign.members.filter((m) => m.memberRole === "REP");
  const repIds = repMembers.map((m) => m.userId);

  const horizonEnd = addDays(now, rules.maxDaysAhead + 2);
  const weekStart = subDays(now, 7);

  const [{ busyBlocks, connectedUserIds, revokedUserIds }, existingBookings, activeHolds] =
    await Promise.all([
      getBusyForReps(actor.orgId, repIds, now, horizonEnd),
      prisma.booking.findMany({
        where: {
          orgId: actor.orgId,
          hostUserId: { in: repIds },
          status: BookingStatus.CONFIRMED,
          startAt: { gte: weekStart, lt: horizonEnd },
        },
        select: { hostUserId: true, startAt: true, endAt: true, status: true },
      }),
      prisma.slotHold.findMany({
        where: {
          orgId: actor.orgId,
          hostUserId: { in: repIds },
          expiresAt: { gt: now },
        },
        select: {
          hostUserId: true,
          startAt: true,
          endAt: true,
          expiresAt: true,
          heldByUserId: true,
        },
      }),
    ]);

  // Weekly booking count per rep for ROUND_ROBIN / LEAST_BOOKED
  const weeklyCounts = new Map<string, number>();
  for (const b of existingBookings) {
    weeklyCounts.set(b.hostUserId, (weeklyCounts.get(b.hostUserId) ?? 0) + 1);
  }

  const reps: LiveBookingDeskRep[] = repMembers.map((m) => ({
    id: m.user.id,
    name: m.user.name ?? m.user.email,
    email: m.user.email,
    timezone: m.user.timezone,
    avatarColor: m.user.avatarColor,
    weight: m.weight,
    weeklyBookingsCount: weeklyCounts.get(m.user.id) ?? 0,
    calendarStatus: revokedUserIds.has(m.user.id)
      ? "REVOKED"
      : connectedUserIds.has(m.user.id)
        ? "CONNECTED"
        : "NOT_CONNECTED",
  }));

  // Fail-safe: exclude reps whose Google Calendar token was revoked until they reconnect
  const eligibleReps: SlotEngineRep[] = reps
    .filter((r) => r.calendarStatus !== "REVOKED")
    .map((r) => ({
      id: r.id,
      timezone: r.timezone,
      weight: r.weight,
      weeklyBookingsCount: r.weeklyBookingsCount,
    }));

  const effectiveViewerTz = viewerTimezone?.trim() || rules.timezone;

  const { days } = computeSlots({
    rules,
    reps: eligibleReps,
    busyBlocks,
    existingBookings,
    activeHolds,
    nowUtc: now,
    viewerTimezone: effectiveViewerTz,
    excludeHoldsByUserId: actor.id,
  });

  return {
    campaign: {
      id: campaign.id,
      code: campaign.code,
      name: campaign.name,
      bookingSlug: campaign.bookingSlug,
      colorId: campaign.colorId,
      clientCode: campaign.client.code,
      clientName: campaign.client.name,
      durationMin: rules.durationMin,
      bufferBefore: rules.bufferBefore,
      bufferAfter: rules.bufferAfter,
      timezone: rules.timezone,
      assignmentMode: rules.assignmentMode,
    },
    viewerTimezone: effectiveViewerTz,
    agentName: actor.name ?? actor.email,
    agentRole: actor.role,
    reps,
    revokedRepNames: reps.filter((r) => r.calendarStatus === "REVOKED").map((r) => r.name),
    days,
    intakeFields: campaign.intakeFields.map((f) => ({
      id: f.id,
      label: f.label,
      type: f.type,
      required: f.required,
      options: Array.isArray(f.options) ? (f.options as string[]) : [],
    })),
  };
}

export async function createCampaignSlotHold(
  session: SessionLike | null,
  bookingSlug: string,
  rawInput: CreateSlotHoldInput,
) {
  const { actor, campaign } = await loadAuthorizedCampaignForBooking(session, bookingSlug);
  const input = createSlotHoldSchema.parse(rawInput);
  const prisma = getPrisma();

  const startAt = new Date(input.startUtc);
  const endAt = new Date(input.endUtc);
  if (endAt <= startAt) {
    throw new Error("Invalid slot time range.");
  }

  const now = new Date();
  const expiresAt = new Date(now.getTime() + HOLD_TTL_MS);

  return prisma.$transaction(async (tx) => {
    // 1. Prune expired holds for this host & release this agent's previous hold on this campaign
    await tx.slotHold.deleteMany({
      where: {
        orgId: actor.orgId,
        OR: [
          { expiresAt: { lte: now } },
          { campaignId: campaign.id, heldByUserId: actor.id },
        ],
      },
    });

    // 2. Check for existing active hold by another agent on the same host slot
    const conflictingHold = await tx.slotHold.findFirst({
      where: {
        orgId: actor.orgId,
        hostUserId: input.hostUserId,
        expiresAt: { gt: now },
        startAt: { lt: endAt },
        endAt: { gt: startAt },
      },
    });

    if (conflictingHold) {
      throw new Error("Another agent is currently holding this slot. Please pick another time or rep.");
    }

    // 3. Create 5-minute lock (also protected by @@unique([hostUserId, startAt, endAt]))
    const hold = await tx.slotHold.create({
      data: {
        orgId: actor.orgId,
        campaignId: campaign.id,
        hostUserId: input.hostUserId,
        heldByUserId: actor.id,
        startAt,
        endAt,
        expiresAt,
      },
    });

    return {
      holdId: hold.id,
      hostUserId: hold.hostUserId,
      expiresAt: hold.expiresAt.toISOString(),
    };
  });
}

function isPostgresExclusionOrUniqueViolation(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const code = (err as { code?: unknown }).code;
  const message = String((err as { message?: unknown }).message ?? "");
  return (
    code === "P2002" ||
    code === "23P01" ||
    message.includes("booking_no_overlap_per_host") ||
    message.includes("23P01")
  );
}

export async function confirmCampaignBooking(
  session: SessionLike | null,
  bookingSlug: string,
  rawInput: ConfirmBookingInput,
) {
  const { actor, campaign } = await loadAuthorizedCampaignForBooking(session, bookingSlug);
  const input = confirmBookingSchema.parse(rawInput);
  const prisma = getPrisma();

  const startAt = new Date(input.startUtc);
  const endAt = new Date(input.endUtc);
  if (endAt <= startAt) {
    throw new Error("Invalid slot range.");
  }

  const bufferBeforeMin = campaign.rules?.bufferBefore ?? 10;
  const bufferAfterMin = campaign.rules?.bufferAfter ?? 10;
  const assignmentMode = campaign.rules?.assignmentMode ?? "AGENT_PICKS";

  const repMembers = campaign.members.filter((m) => m.memberRole === "REP");
  if (repMembers.length === 0) {
    throw new Error("No sales reps are assigned to this campaign.");
  }

  // Pick host rep using campaign assignment mode — filter to actually FREE reps first!
  const weekStart = subDays(new Date(), 7);
  const windowStart = new Date(startAt.getTime() - bufferBeforeMin * 60_000);
  const windowEnd = new Date(endAt.getTime() + bufferAfterMin * 60_000);
  const allRepIds = repMembers.map((m) => m.userId);

  const [repCountsRaw, overlappingBookings, overlappingHolds, busyCalData] =
    await Promise.all([
      prisma.booking.groupBy({
        by: ["hostUserId"],
        where: {
          orgId: actor.orgId,
          hostUserId: { in: allRepIds },
          status: BookingStatus.CONFIRMED,
          startAt: { gte: weekStart },
        },
        _count: { id: true },
      }),
      prisma.booking.findMany({
        where: {
          orgId: actor.orgId,
          hostUserId: { in: allRepIds },
          status: { in: [BookingStatus.CONFIRMED, BookingStatus.IN_PROGRESS] },
          startAt: { lt: windowEnd },
          endAt: { gt: windowStart },
        },
        select: { hostUserId: true },
      }),
      prisma.slotHold.findMany({
        where: {
          orgId: actor.orgId,
          hostUserId: { in: allRepIds },
          expiresAt: { gt: new Date() },
          ...(input.holdId ? { id: { not: input.holdId } } : {}),
          heldByUserId: { not: actor.id },
          startAt: { lt: windowEnd },
          endAt: { gt: windowStart },
        },
        select: { hostUserId: true },
      }),
      getBusyForReps(actor.orgId, allRepIds, windowStart, windowEnd),
    ]);

  const busyRepIds = new Set<string>([
    ...overlappingBookings.map((b) => b.hostUserId),
    ...overlappingHolds.map((h) => h.hostUserId),
    ...busyCalData.busyBlocks
      .filter((b) => b.startAt < windowEnd && b.endAt > windowStart)
      .map((b) => b.userId),
    ...busyCalData.revokedUserIds,
  ]);

  const freeRepMembers = repMembers.filter((m) => !busyRepIds.has(m.userId));
  if (input.hostUserId && assignmentMode === "AGENT_PICKS") {
    const requestedMember = repMembers.find((m) => m.userId === input.hostUserId);
    if (!requestedMember) {
      throw new Error("Selected host rep is not assigned to this campaign.");
    }
    if (busyRepIds.has(input.hostUserId)) {
      throw new Error(
        "Selected host rep is currently held or busy for this slot. Please select another time or rep.",
      );
    }
  }
  const candidateMembers = freeRepMembers;

  if (candidateMembers.length === 0) {
    throw new Error(
      "All assigned reps are busy for this slot. Please select another available time.",
    );
  }

  const countMap = new Map(repCountsRaw.map((r) => [r.hostUserId, r._count.id]));

  const chosenRep = pickAssignedRep(
    assignmentMode,
    candidateMembers.map((m) => ({
      id: m.userId,
      weight: m.weight,
      weeklyBookingsCount: countMap.get(m.userId) ?? 0,
    })),
    input.hostUserId,
  );
  const repRecord = repMembers.find((m) => m.userId === chosenRep.id)!.user;

  // Duplicate prospect check inside this campaign
  const existingContact = await prisma.contact.findFirst({
    where: { orgId: actor.orgId, email: input.prospectEmail },
  });
  if (existingContact && !input.allowDuplicate) {
    const duplicateBooking = await prisma.booking.findFirst({
      where: {
        orgId: actor.orgId,
        campaignId: campaign.id,
        contactId: existingContact.id,
        status: BookingStatus.CONFIRMED,
        endAt: { gt: new Date() },
      },
    });
    if (duplicateBooking) {
      return {
        status: "duplicate_warning" as const,
        message: `${input.prospectEmail} already has a confirmed booking in campaign ${campaign.code}. Confirm again to book anyway.`,
      };
    }
  }

  // Layer 2: Live Google Calendar free/busy re-check right before confirming!
  const liveRecheck = await recheckRepFreeBusyLive({
    orgId: actor.orgId,
    hostUserId: chosenRep.id,
    windowStartUtc: new Date(startAt.getTime() - bufferBeforeMin * 60_000),
    windowEndUtc: new Date(endAt.getTime() + bufferAfterMin * 60_000),
  });

  if (liveRecheck.busy) {
    throw new Error(
      `${repRecord.name ?? repRecord.email} just became busy on Google Calendar for this slot. Please select another time.`,
    );
  }

  // Layer 3: Atomic Postgres transaction protected by GiST exclusion constraint `booking_no_overlap_per_host`
  let createdBooking;
  try {
    createdBooking = await prisma.$transaction(async (tx) => {
      const contact = existingContact
        ? await tx.contact.update({
            where: { id: existingContact.id },
            data: {
              name: input.prospectName,
              company: input.company,
              phone: input.phone || existingContact.phone,
            },
          })
        : await tx.contact.create({
            data: {
              orgId: actor.orgId,
              clientId: campaign.client.id,
              name: input.prospectName,
              email: input.prospectEmail,
              company: input.company,
              phone: input.phone || null,
            },
          });

      const booking = await tx.booking.create({
        data: {
          orgId: actor.orgId,
          campaignId: campaign.id,
          hostUserId: chosenRep.id,
          bookedByUserId: actor.id,
          contactId: contact.id,
          startAt,
          endAt,
          status: BookingStatus.CONFIRMED,
          prospectTimezone: input.prospectTimezone || "Asia/Kolkata",
          intakeAnswers: {
            ...input.intakeAnswers,
            notes: input.notes,
          },
          manageToken: crypto.randomBytes(16).toString("hex"),
        },
      });

      // Consume the agent's active hold
      await tx.slotHold.deleteMany({
        where: {
          orgId: actor.orgId,
          campaignId: campaign.id,
          heldByUserId: actor.id,
        },
      });

      await tx.auditLog.create({
        data: {
          orgId: actor.orgId,
          actorId: actor.id,
          action: "booking.created",
          entity: "Booking",
          entityId: booking.id,
          details: {
            campaignCode: campaign.code,
            hostUserId: chosenRep.id,
            prospectEmail: input.prospectEmail,
            startAt: startAt.toISOString(),
          },
        },
      });

      return booking;
    });
  } catch (err) {
    if (isPostgresExclusionOrUniqueViolation(err)) {
      throw new Error(
        "This slot was just confirmed by another agent (prevented double booking). Please select another time.",
      );
    }
    throw err;
  }

  // Write Google Calendar event with prospect invited (when rep has connected Google Calendar)
  const roomSlug = `dfc-${campaign.code.toLowerCase()}-${createdBooking.id.slice(0, 6)}`;
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/+$/, "");
  const signedManageToken = createBookingManageToken({
    bookingId: createdBooking.id,
    orgId: actor.orgId,
    action: "manage",
    recipientRole: "prospect",
    recipientEmail: input.prospectEmail,
    bookingEndAt: endAt,
  });
  const manageUrl = buildBookingManageUrl(signedManageToken);

  const googleResult = await createGoogleBookingEvent({
    orgId: actor.orgId,
    hostUserId: chosenRep.id,
    summary: `${campaign.name} — ${input.prospectName} (${input.company})`,
    description: [
      `Campaign: ${campaign.code} (${campaign.client.name})`,
      `Prospect: ${input.prospectName} <${input.prospectEmail}>`,
      input.phone ? `Phone: ${input.phone}` : null,
      input.notes ? `Notes: ${input.notes}` : null,
      `DemandFlow Connect Room: ${appUrl}/room/${createdBooking.id}`,
      `Manage / Reschedule: ${manageUrl}`,
    ]
      .filter(Boolean)
      .join("\n"),
    startUtc: startAt,
    endUtc: endAt,
    prospectEmail: input.prospectEmail,
  });

  if (googleResult.googleEventId) {
    await prisma.booking.update({
      where: { id: createdBooking.id },
      data: { googleEventId: googleResult.googleEventId },
    });
  }

  // Schedule idempotent 24h & 1h reminders and send branded confirmation emails (+ .ics)
  try {
    await scheduleRemindersForBooking({
      orgId: actor.orgId,
      bookingId: createdBooking.id,
      startAtUtc: startAt,
      prospectName: input.prospectName,
      prospectEmail: input.prospectEmail,
      prospectTimezone: createdBooking.prospectTimezone,
      repName: repRecord.name ?? repRecord.email,
      repEmail: repRecord.email,
      repTimezone: repRecord.timezone,
    });
    await sendBookingConfirmationEmails({
      bookingId: createdBooking.id,
      orgId: actor.orgId,
      campaignCode: campaign.code,
      campaignName: campaign.name,
      clientName: campaign.client.name,
      hostName: repRecord.name ?? repRecord.email,
      hostEmail: repRecord.email,
      hostTimezone: repRecord.timezone,
      prospectName: input.prospectName,
      prospectEmail: input.prospectEmail,
      prospectTimezone: createdBooking.prospectTimezone,
      startAt,
      endAt,
      icsSequence: createdBooking.icsSequence,
    });
  } catch (mailErr) {
    console.error("[booking] confirmation email/reminder scheduling failed:", mailErr);
  }

  await createNotificationsForUsers({
    orgId: actor.orgId,
    userIds: [chosenRep.id],
    type: "NEW_BOOKING",
    title: `New campaign booking: ${campaign.code}`,
    body: `${input.prospectName} (${input.company}) booked ${campaign.name} via ${actor.name ?? actor.email}.`,
    href: `/meetings?bookingId=${createdBooking.id}`,
  }).catch(() => null);

  return {
    status: "confirmed" as const,
    booking: {
      id: createdBooking.id,
      manageToken: createdBooking.manageToken,
      repName: repRecord.name ?? repRecord.email,
      roomSlug,
      googleEventId: googleResult.googleEventId,
      googleWarning: googleResult.warning ?? null,
    },
  };
}
