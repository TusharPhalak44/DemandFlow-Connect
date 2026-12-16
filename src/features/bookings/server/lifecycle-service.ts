import { addDays } from "date-fns";
import { BookingStatus, Prisma } from "@prisma/client";
import { getPrisma } from "@/lib/db";
import {
  AuthError,
  requireRole,
  type SessionActor,
  type SessionLike,
} from "@/features/auth/server/permissions";
import { DEFAULT_WORKING_HOURS } from "@/features/campaigns/server/campaign-service";
import type { WorkingHoursMap } from "@/features/campaigns/lib/schemas";
import {
  cancelGoogleBookingEvent,
  getBusyForReps,
  recheckRepFreeBusyLive,
  updateGoogleBookingEvent,
} from "@/features/calendar/server/calendar-service";
import {
  computeSlots,
  type ComputedSlotDay,
} from "@/features/scheduling/lib/compute-slots";
import {
  buildBookingRoomUrl,
  sendBookingCancelledEmails,
  sendBookingRescheduledEmails,
  type BookingEmailContext,
} from "@/features/emails/server/mailer";
import {
  scheduleRemindersForBooking,
  skipPendingRemindersForBooking,
} from "@/features/reminders/server/reminder-service";
import {
  buildBookingManageUrl,
  createBookingManageToken,
  verifyBookingManageToken,
} from "../lib/manage-token";
import {
  buildGuestRoomJoinUrl,
  createGuestRoomToken,
} from "@/features/rooms/lib/room-token";
import { createNotificationsForUsers } from "@/features/notifications/server/notification-service";

export class BookingConflictError extends Error {
  status = 409;
  constructor(message: string) {
    super(message);
    this.name = "BookingConflictError";
  }
}

export class BookingStateError extends Error {
  status = 400;
  constructor(message: string) {
    super(message);
    this.name = "BookingStateError";
  }
}

export class BookingNotFoundError extends Error {
  status = 404;
  constructor(message = "Booking not found.") {
    super(message);
    this.name = "BookingNotFoundError";
  }
}

export function isPostgresBookingOverlapError(err: unknown): boolean {
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") return true;
  }
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes("booking_no_overlap_per_host") ||
    msg.includes("23P01") ||
    msg.includes("exclusion constraint")
  );
}

/**
 * Pure conflict checker for rescheduling a booking.
 * Excludes the booking's own old time slot (and its own synced Google busy block if exact match),
 * while enforcing campaign buffers, other confirmed bookings, active holds, and Google busy blocks.
 */
export function checkRescheduleSlotConflicts(params: {
  currentBookingId: string;
  currentStartAt: Date;
  currentEndAt: Date;
  hasGoogleEvent: boolean;
  newStartAt: Date;
  newEndAt: Date;
  bufferBeforeMin: number;
  bufferAfterMin: number;
  existingBookings: Array<{ id: string; startAt: Date; endAt: Date }>;
  activeHolds: Array<{ startAt: Date; endAt: Date; expiresAt: Date }>;
  busyBlocks: Array<{ startAt: Date; endAt: Date }>;
  liveGoogleBusy?: boolean;
  now?: Date;
}): { available: true } | { available: false; reason: string } {
  const now = params.now ?? new Date();

  if (
    Number.isNaN(params.newStartAt.getTime()) ||
    Number.isNaN(params.newEndAt.getTime()) ||
    params.newEndAt <= params.newStartAt
  ) {
    return { available: false, reason: "Invalid reschedule slot: end time must be after start time." };
  }

  if (params.newStartAt.getTime() < now.getTime()) {
    return { available: false, reason: "Cannot reschedule a meeting into the past." };
  }

  const beforeMs = params.bufferBeforeMin * 60_000;
  const afterMs = params.bufferAfterMin * 60_000;
  const paddedStart = params.newStartAt.getTime() - beforeMs;
  const paddedEnd = params.newEndAt.getTime() + afterMs;

  // 1. Existing confirmed bookings for the host (excluding the booking being moved)
  for (const b of params.existingBookings) {
    if (b.id === params.currentBookingId) continue;
    if (b.startAt.getTime() < paddedEnd && b.endAt.getTime() > paddedStart) {
      return {
        available: false,
        reason: "The rep already has another confirmed booking (or buffer) in this time slot.",
      };
    }
  }

  // 2. Active unexpired holds
  for (const h of params.activeHolds) {
    if (h.expiresAt.getTime() <= now.getTime()) continue;
    if (h.startAt.getTime() < paddedEnd && h.endAt.getTime() > paddedStart) {
      return {
        available: false,
        reason: "Another agent currently holds this slot. Please pick a different time.",
      };
    }
  }

  // 3. Cached Google Calendar busy blocks (ignoring exact self-event match when moving own Google event)
  const oldStartMs = params.currentStartAt.getTime();
  const oldEndMs = params.currentEndAt.getTime();
  for (const bb of params.busyBlocks) {
    if (
      params.hasGoogleEvent &&
      bb.startAt.getTime() === oldStartMs &&
      bb.endAt.getTime() === oldEndMs
    ) {
      continue;
    }
    if (bb.startAt.getTime() < paddedEnd && bb.endAt.getTime() > paddedStart) {
      return {
        available: false,
        reason: "The rep is busy on Google Calendar during this slot.",
      };
    }
  }

  // 4. Live Google Calendar free/busy check
  if (params.liveGoogleBusy) {
    return {
      available: false,
      reason: "The rep just became busy on Google Calendar for this slot. Please choose another time.",
    };
  }

  return { available: true };
}

const BOOKING_FULL_INCLUDE = {
  campaign: {
    include: {
      client: {
        select: { id: true, code: true, name: true, managerId: true },
      },
      rules: true,
      members: {
        select: { userId: true, memberRole: true },
      },
    },
  },
  host: {
    select: { id: true, name: true, email: true, timezone: true, avatarColor: true },
  },
  bookedBy: {
    select: { id: true, name: true, email: true },
  },
  contact: {
    select: { id: true, name: true, email: true, company: true, phone: true, title: true },
  },
} as const;

type LoadedBooking = Prisma.BookingGetPayload<{ include: typeof BOOKING_FULL_INCLUDE }>;

function assertActorCanAccessBooking(
  actor: SessionActor,
  booking: LoadedBooking,
  requireMutate: boolean,
  assignedClientId?: string | null,
) {
  if (booking.orgId !== actor.orgId) {
    throw new AuthError(403, "Forbidden: booking belongs to another organization.");
  }

  if (actor.role === "ADMIN") return;

  if (actor.role === "CAMPAIGN_MANAGER") {
    const managerId = booking.campaign?.client?.managerId ?? null;
    if (managerId !== actor.id) {
      throw new AuthError(403, "Forbidden: you can only access bookings for clients you manage.");
    }
    return;
  }

  if (actor.role === "REP") {
    if (booking.hostUserId !== actor.id) {
      throw new AuthError(403, "Forbidden: reps can only manage their own hosted bookings.");
    }
    return;
  }

  if (actor.role === "AGENT") {
    const assignedToCampaign =
      booking.campaign?.members.some(
        (m) => m.userId === actor.id && m.memberRole === "AGENT",
      ) ?? false;
    if (!assignedToCampaign && booking.bookedByUserId !== actor.id) {
      throw new AuthError(403, "Forbidden: you are not assigned to this campaign.");
    }
    return;
  }

  // CLIENT_VIEWER: read-only & strictly scoped to their assigned clientId
  if (requireMutate) {
    throw new AuthError(403, "Forbidden: Client Viewers have read-only access.");
  }
  const bookingClientId = booking.campaign?.client?.id ?? null;
  if (!assignedClientId || !bookingClientId || bookingClientId !== assignedClientId) {
    throw new AuthError(
      403,
      "Forbidden: client viewers may only access bookings for their assigned client workspace.",
    );
  }
}

function toEmailContext(booking: LoadedBooking): BookingEmailContext {
  return {
    bookingId: booking.id,
    orgId: booking.orgId,
    campaignCode: booking.campaign?.code ?? "MEETING",
    campaignName: booking.campaign?.name ?? "Scheduled Session",
    clientName: booking.campaign?.client?.name ?? "TaRaj Global",
    hostName: booking.host.name ?? booking.host.email,
    hostEmail: booking.host.email,
    hostTimezone: booking.host.timezone,
    prospectName: booking.contact.name,
    prospectEmail: booking.contact.email,
    prospectTimezone: booking.prospectTimezone,
    startAt: booking.startAt,
    endAt: booking.endAt,
    icsSequence: booking.icsSequence,
  };
}

export interface BookingDetailDTO {
  id: string;
  status: BookingStatus;
  startAt: string;
  endAt: string;
  prospectTimezone: string;
  cancellationReason: string | null;
  cancelledAt: string | null;
  outcomeNotes: string | null;
  rescheduleCount: number;
  googleEventId: string | null;
  roomUrl: string;
  guestJoinUrl: string;
  manageUrl: string;
  canMutate: boolean;
  roomMessagesCount: number;
  recordings: Array<{
    id: string;
    status: string;
    storageProvider: string;
    durationSec: number | null;
    startedAt: string;
    transcriptStatus: string;
    downloadUrl: string;
  }>;
  campaign: {
    id: string;
    code: string;
    name: string;
    colorId: number;
    bookingSlug: string;
    durationMin: number;
    clientId: string;
    clientCode: string;
    clientName: string;
  } | null;
  host: {
    id: string;
    name: string;
    email: string;
    timezone: string;
    avatarColor: number;
  };
  bookedBy: { id: string; name: string; email: string } | null;
  contact: {
    id: string;
    name: string;
    email: string;
    company: string | null;
    phone: string | null;
    title: string | null;
  };
  intakeAnswers: Record<string, unknown>;
  auditLogs: Array<{
    id: string;
    action: string;
    actorName: string;
    createdAt: string;
    details: Record<string, unknown> | null;
  }>;
}

export async function getBookingDetailForActor(
  session: SessionLike | null,
  bookingId: string,
): Promise<BookingDetailDTO> {
  const actor = requireRole(session, [
    "ADMIN",
    "CAMPAIGN_MANAGER",
    "REP",
    "AGENT",
    "CLIENT_VIEWER",
  ]);
  const prisma = getPrisma();

  const booking = await prisma.booking.findFirst({
    where: { id: bookingId, orgId: actor.orgId },
    include: BOOKING_FULL_INCLUDE,
  });
  if (!booking) throw new BookingNotFoundError();

  let assignedClientId: string | null = null;
  if (actor.role === "CLIENT_VIEWER") {
    const dbUser = await prisma.user.findUnique({
      where: { id: actor.id },
      select: { clientId: true },
    });
    assignedClientId = dbUser?.clientId ?? null;
  }

  assertActorCanAccessBooking(actor, booking, false, assignedClientId);

  const isClientViewer = actor.role === "CLIENT_VIEWER";

  const [logs, recordings, roomMessagesCount] = await Promise.all([
    isClientViewer
      ? Promise.resolve([])
      : prisma.auditLog.findMany({
          where: { orgId: actor.orgId, entity: "Booking", entityId: booking.id },
          orderBy: { createdAt: "desc" },
          take: 20,
          include: { actor: { select: { name: true, email: true } } },
        }),
    isClientViewer
      ? Promise.resolve([])
      : prisma.meetingRecording.findMany({
          where: { orgId: actor.orgId, bookingId: booking.id },
          orderBy: { startedAt: "desc" },
        }),
    isClientViewer
      ? Promise.resolve(0)
      : prisma.roomMessage.count({
          where: { orgId: actor.orgId, bookingId: booking.id },
        }),
  ]);

  const token = createBookingManageToken({
    bookingId: booking.id,
    orgId: booking.orgId,
    action: "manage",
    recipientRole: "prospect",
    recipientEmail: booking.contact.email,
    bookingEndAt: booking.endAt,
  });

  const guestRoomToken = createGuestRoomToken({
    bookingId: booking.id,
    orgId: booking.orgId,
    guestName: booking.contact.name,
    guestEmail: booking.contact.email,
    bookingEndAt: booking.endAt,
  });

  return {
    id: booking.id,
    status: booking.status,
    startAt: booking.startAt.toISOString(),
    endAt: booking.endAt.toISOString(),
    prospectTimezone: booking.prospectTimezone,
    cancellationReason: booking.cancellationReason,
    cancelledAt: booking.cancelledAt ? booking.cancelledAt.toISOString() : null,
    outcomeNotes: booking.outcomeNotes,
    rescheduleCount: booking.rescheduleCount,
    googleEventId: booking.googleEventId,
    roomUrl: isClientViewer
      ? ""
      : buildBookingRoomUrl(booking.campaign?.code ?? "meeting", booking.id),
    guestJoinUrl: isClientViewer ? "" : buildGuestRoomJoinUrl(booking.id, guestRoomToken),
    manageUrl: isClientViewer ? "" : buildBookingManageUrl(token),
    canMutate: !isClientViewer,
    roomMessagesCount,
    recordings: recordings.map((r) => ({
      id: r.id,
      status: r.status,
      storageProvider: r.storageProvider,
      durationSec: r.durationSec,
      startedAt: r.startedAt.toISOString(),
      transcriptStatus: r.transcriptStatus,
      downloadUrl: `/api/recordings/${r.id}/download`,
    })),
    campaign: booking.campaign
      ? {
          id: booking.campaign.id,
          code: booking.campaign.code,
          name: booking.campaign.name,
          colorId: booking.campaign.colorId,
          bookingSlug: booking.campaign.bookingSlug,
          durationMin: booking.campaign.rules?.durationMin ?? 30,
          clientId: booking.campaign.client.id,
          clientCode: booking.campaign.client.code,
          clientName: booking.campaign.client.name,
        }
      : null,
    host: {
      id: booking.host.id,
      name: booking.host.name ?? booking.host.email,
      email: booking.host.email,
      timezone: booking.host.timezone,
      avatarColor: booking.host.avatarColor,
    },
    bookedBy: booking.bookedBy
      ? {
          id: booking.bookedBy.id,
          name: booking.bookedBy.name ?? booking.bookedBy.email,
          email: booking.bookedBy.email,
        }
      : null,
    contact: booking.contact,
    intakeAnswers:
      booking.intakeAnswers && typeof booking.intakeAnswers === "object"
        ? (booking.intakeAnswers as Record<string, unknown>)
        : {},
    auditLogs: logs.map((l) => ({
      id: l.id,
      action: l.action,
      actorName: l.actor?.name ?? l.actor?.email ?? "System / Email Link",
      createdAt: l.createdAt.toISOString(),
      details:
        l.details && typeof l.details === "object"
          ? (l.details as Record<string, unknown>)
          : null,
    })),
  };
}

export async function getRescheduleSlotsForBooking(params: {
  orgId: string;
  bookingId: string;
  viewerTimezone?: string;
}): Promise<{
  viewerTimezone: string;
  durationMin: number;
  days: ComputedSlotDay[];
}> {
  const prisma = getPrisma();
  const booking = await prisma.booking.findFirst({
    where: { id: params.bookingId, orgId: params.orgId },
    include: BOOKING_FULL_INCLUDE,
  });
  if (!booking) throw new BookingNotFoundError();

  const now = new Date();
  const rules = {
    durationMin: booking.campaign?.rules?.durationMin ?? 30,
    bufferBefore: booking.campaign?.rules?.bufferBefore ?? 10,
    bufferAfter: booking.campaign?.rules?.bufferAfter ?? 10,
    minNoticeMin: Math.min(booking.campaign?.rules?.minNoticeMin ?? 60, 120),
    maxDaysAhead: booking.campaign?.rules?.maxDaysAhead ?? 14,
    dailyCapPerRep: booking.campaign?.rules?.dailyCapPerRep ?? 8,
    workingHours:
      (booking.campaign?.rules?.workingHours as WorkingHoursMap | null) ??
      DEFAULT_WORKING_HOURS,
    timezone: booking.campaign?.rules?.timezone ?? booking.host.timezone,
    blackoutDates: (booking.campaign?.rules?.blackoutDates as string[] | null) ?? [],
    assignmentMode: booking.campaign?.rules?.assignmentMode ?? ("AGENT_PICKS" as const),
  };

  const horizonEnd = addDays(now, rules.maxDaysAhead + 2);
  const [{ busyBlocks }, otherBookings, activeHolds] = await Promise.all([
    getBusyForReps(booking.orgId, [booking.hostUserId], now, horizonEnd),
    prisma.booking.findMany({
      where: {
        orgId: booking.orgId,
        hostUserId: booking.hostUserId,
        id: { not: booking.id },
        status: BookingStatus.CONFIRMED,
        endAt: { gt: now },
      },
      select: { hostUserId: true, startAt: true, endAt: true, status: true },
    }),
    prisma.slotHold.findMany({
      where: {
        orgId: booking.orgId,
        hostUserId: booking.hostUserId,
        expiresAt: { gt: now },
      },
      select: { hostUserId: true, startAt: true, endAt: true, expiresAt: true },
    }),
  ]);

  // Exclude self-event busy block if Google Calendar synced this booking
  const filteredBusy = booking.googleEventId
    ? busyBlocks.filter(
        (bb) =>
          !(
            bb.startAt.getTime() === booking.startAt.getTime() &&
            bb.endAt.getTime() === booking.endAt.getTime()
          ),
      )
    : busyBlocks;

  const tz = params.viewerTimezone || booking.prospectTimezone || "Asia/Kolkata";

  const computed = computeSlots({
    nowUtc: now,
    viewerTimezone: tz,
    rules,
    reps: [
      {
        id: booking.host.id,
        timezone: booking.host.timezone,
      },
    ],
    busyBlocks: filteredBusy,
    existingBookings: otherBookings,
    activeHolds,
  });

  return { viewerTimezone: tz, durationMin: rules.durationMin, days: computed.days };
}

async function performReschedule(params: {
  booking: LoadedBooking;
  newStartAt: Date;
  newEndAt: Date;
  actorId: string | null;
  source: "sheet" | "email_link";
  actorLabel: string;
  reason?: string | null;
}) {
  const { booking, newStartAt, newEndAt } = params;
  if (
    booking.status !== BookingStatus.CONFIRMED &&
    booking.status !== BookingStatus.RESCHEDULED
  ) {
    throw new BookingStateError(
      `Cannot reschedule a booking with status ${booking.status}.`,
    );
  }

  const prisma = getPrisma();
  const bufferBeforeMin = booking.campaign?.rules?.bufferBefore ?? 10;
  const bufferAfterMin = booking.campaign?.rules?.bufferAfter ?? 10;
  const paddedStart = new Date(newStartAt.getTime() - bufferBeforeMin * 60_000);
  const paddedEnd = new Date(newEndAt.getTime() + bufferAfterMin * 60_000);

  const [{ busyBlocks }, existingBookings, activeHolds] = await Promise.all([
    getBusyForReps(booking.orgId, [booking.hostUserId], paddedStart, paddedEnd),
    prisma.booking.findMany({
      where: {
        orgId: booking.orgId,
        hostUserId: booking.hostUserId,
        status: BookingStatus.CONFIRMED,
        startAt: { lt: paddedEnd },
        endAt: { gt: paddedStart },
      },
      select: { id: true, startAt: true, endAt: true },
    }),
    prisma.slotHold.findMany({
      where: {
        orgId: booking.orgId,
        hostUserId: booking.hostUserId,
        expiresAt: { gt: new Date() },
      },
      select: { startAt: true, endAt: true, expiresAt: true },
    }),
  ]);

  // Live Google free/busy check (only when moving outside the booking's own Google event window)
  const overlapsSelfWindow =
    Boolean(booking.googleEventId) &&
    booking.startAt.getTime() < paddedEnd.getTime() &&
    booking.endAt.getTime() > paddedStart.getTime();

  let liveGoogleBusy = false;
  if (!overlapsSelfWindow) {
    try {
      const liveCheck = await recheckRepFreeBusyLive({
        orgId: booking.orgId,
        hostUserId: booking.hostUserId,
        windowStartUtc: paddedStart,
        windowEndUtc: paddedEnd,
      });
      liveGoogleBusy = liveCheck.busy;
    } catch {
      // Non-fatal if token was revoked; calendar-service already marks REVOKED
    }
  }

  const conflict = checkRescheduleSlotConflicts({
    currentBookingId: booking.id,
    currentStartAt: booking.startAt,
    currentEndAt: booking.endAt,
    hasGoogleEvent: Boolean(booking.googleEventId),
    newStartAt,
    newEndAt,
    bufferBeforeMin,
    bufferAfterMin,
    existingBookings,
    activeHolds,
    busyBlocks,
    liveGoogleBusy,
  });

  if (!conflict.available) {
    throw new BookingConflictError(conflict.reason);
  }

  const previousStartAt = booking.startAt;
  const previousEndAt = booking.endAt;

  let updated;
  try {
    updated = await prisma.$transaction(async (tx) => {
      const row = await tx.booking.update({
        where: { id: booking.id },
        data: {
          startAt: newStartAt,
          endAt: newEndAt,
          status: BookingStatus.CONFIRMED,
          rescheduleCount: { increment: 1 },
          icsSequence: { increment: 1 },
        },
        include: BOOKING_FULL_INCLUDE,
      });

      await tx.auditLog.create({
        data: {
          orgId: booking.orgId,
          actorId: params.actorId,
          action: "booking.rescheduled",
          entity: "Booking",
          entityId: booking.id,
          details: {
            source: params.source,
            actorLabel: params.actorLabel,
            previousStartAt: previousStartAt.toISOString(),
            previousEndAt: previousEndAt.toISOString(),
            newStartAt: newStartAt.toISOString(),
            newEndAt: newEndAt.toISOString(),
            reason: params.reason ?? null,
          },
        },
      });

      return row;
    });
  } catch (err) {
    if (isPostgresBookingOverlapError(err)) {
      throw new BookingConflictError(
        "This slot was just confirmed by another booking. Please pick another time.",
      );
    }
    throw err;
  }

  // Re-schedule reminders for new slot
  await skipPendingRemindersForBooking(booking.orgId, booking.id);
  await scheduleRemindersForBooking({
    orgId: booking.orgId,
    bookingId: booking.id,
    startAtUtc: newStartAt,
    prospectName: updated.contact.name,
    prospectEmail: updated.contact.email,
    prospectTimezone: updated.prospectTimezone,
    repName: updated.host.name ?? updated.host.email,
    repEmail: updated.host.email,
    repTimezone: updated.host.timezone,
  });

  // Sync Google Calendar event when connected
  const googleSync = await updateGoogleBookingEvent({
    orgId: booking.orgId,
    hostUserId: booking.hostUserId,
    googleEventId: booking.googleEventId,
    startUtc: newStartAt,
    endUtc: newEndAt,
  });

  // Send reschedule notice emails (+ updated .ics)
  try {
    await sendBookingRescheduledEmails(
      toEmailContext(updated),
      previousStartAt,
      previousEndAt,
      params.reason,
    );
  } catch (err) {
    console.error("[booking] reschedule email send failed:", err);
  }

  return {
    bookingId: updated.id,
    startAt: updated.startAt.toISOString(),
    endAt: updated.endAt.toISOString(),
    status: updated.status,
    rescheduleCount: updated.rescheduleCount,
    googleSynced: googleSync.synced,
    googleWarning: googleSync.warning ?? null,
  };
}

async function performCancel(params: {
  booking: LoadedBooking;
  actorId: string | null;
  source: "sheet" | "email_link";
  actorLabel: string;
  reason?: string | null;
}) {
  const { booking } = params;
  if (booking.status === BookingStatus.CANCELLED) {
    throw new BookingStateError("This booking is already cancelled.");
  }
  if (booking.status === BookingStatus.COMPLETED) {
    throw new BookingStateError("Completed meetings cannot be cancelled.");
  }

  const prisma = getPrisma();
  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.booking.update({
      where: { id: booking.id },
      data: {
        status: BookingStatus.CANCELLED,
        cancelledAt: new Date(),
        cancellationReason: params.reason?.trim() || null,
        icsSequence: { increment: 1 },
      },
      include: BOOKING_FULL_INCLUDE,
    });

    await tx.auditLog.create({
      data: {
        orgId: booking.orgId,
        actorId: params.actorId,
        action: "booking.cancelled",
        entity: "Booking",
        entityId: booking.id,
        details: {
          source: params.source,
          actorLabel: params.actorLabel,
          reason: params.reason?.trim() || null,
          cancelledStartAt: booking.startAt.toISOString(),
        },
      },
    });

    return row;
  });

  await skipPendingRemindersForBooking(booking.orgId, booking.id);

  const googleSync = await cancelGoogleBookingEvent({
    orgId: booking.orgId,
    hostUserId: booking.hostUserId,
    googleEventId: booking.googleEventId,
  });

  try {
    await sendBookingCancelledEmails(toEmailContext(updated), params.reason);
  } catch (err) {
    console.error("[booking] cancel email send failed:", err);
  }

  return {
    bookingId: updated.id,
    status: updated.status,
    cancelledAt: updated.cancelledAt?.toISOString() ?? null,
    googleSynced: googleSync.synced,
    googleWarning: googleSync.warning ?? null,
  };
}

export async function rescheduleBookingAsUser(params: {
  session: SessionLike | null;
  bookingId: string;
  newStartUtc: string;
  newEndUtc: string;
  reason?: string;
}) {
  const actor = requireRole(params.session, [
    "ADMIN",
    "CAMPAIGN_MANAGER",
    "REP",
    "AGENT",
  ]);
  const prisma = getPrisma();
  const booking = await prisma.booking.findFirst({
    where: { id: params.bookingId, orgId: actor.orgId },
    include: BOOKING_FULL_INCLUDE,
  });
  if (!booking) throw new BookingNotFoundError();
  assertActorCanAccessBooking(actor, booking, true);

  return performReschedule({
    booking,
    newStartAt: new Date(params.newStartUtc),
    newEndAt: new Date(params.newEndUtc),
    actorId: actor.id,
    source: "sheet",
    actorLabel: actor.name ?? actor.email,
    reason: params.reason,
  });
}

export async function cancelBookingAsUser(params: {
  session: SessionLike | null;
  bookingId: string;
  reason?: string;
}) {
  const actor = requireRole(params.session, [
    "ADMIN",
    "CAMPAIGN_MANAGER",
    "REP",
    "AGENT",
  ]);
  const prisma = getPrisma();
  const booking = await prisma.booking.findFirst({
    where: { id: params.bookingId, orgId: actor.orgId },
    include: BOOKING_FULL_INCLUDE,
  });
  if (!booking) throw new BookingNotFoundError();
  assertActorCanAccessBooking(actor, booking, true);

  return performCancel({
    booking,
    actorId: actor.id,
    source: "sheet",
    actorLabel: actor.name ?? actor.email,
    reason: params.reason,
  });
}

export async function updateBookingOutcomeAsUser(params: {
  session: SessionLike | null;
  bookingId: string;
  outcome: "COMPLETED" | "NO_SHOW";
  notes?: string;
}) {
  const actor = requireRole(params.session, [
    "ADMIN",
    "CAMPAIGN_MANAGER",
    "REP",
    "AGENT",
  ]);
  const prisma = getPrisma();
  const booking = await prisma.booking.findFirst({
    where: { id: params.bookingId, orgId: actor.orgId },
    include: BOOKING_FULL_INCLUDE,
  });
  if (!booking) throw new BookingNotFoundError();
  assertActorCanAccessBooking(actor, booking, true);

  if (booking.status === BookingStatus.CANCELLED) {
    throw new BookingStateError("Cannot mark a cancelled booking as completed or no-show.");
  }

  const nextStatus =
    params.outcome === "COMPLETED" ? BookingStatus.COMPLETED : BookingStatus.NO_SHOW;

  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.booking.update({
      where: { id: booking.id },
      data: {
        status: nextStatus,
        outcomeNotes: params.notes?.trim() || null,
      },
    });

    await tx.auditLog.create({
      data: {
        orgId: booking.orgId,
        actorId: actor.id,
        action:
          params.outcome === "COMPLETED"
            ? "booking.marked_completed"
            : "booking.marked_no_show",
        entity: "Booking",
        entityId: booking.id,
        details: {
          outcome: params.outcome,
          notes: params.notes?.trim() || null,
        },
      },
    });

    return row;
  });

  await skipPendingRemindersForBooking(booking.orgId, booking.id);

  if (params.outcome === "NO_SHOW") {
    await createNotificationsForUsers({
      orgId: booking.orgId,
      userIds: [booking.hostUserId, booking.bookedByUserId ?? ""].filter(Boolean),
      type: "NO_SHOW",
      title: `No-show recorded: ${booking.contact.name}`,
      body: `${booking.campaign?.code ?? "Meeting"} was marked No-Show. Follow up to reschedule.`,
      href: "/calendar",
    }).catch(() => null);
  }

  return {
    bookingId: updated.id,
    status: updated.status,
    outcomeNotes: updated.outcomeNotes,
  };
}

// ─── Public Signed Token Flows (Email Reschedule / Cancel Links) ────────────

export async function getPublicBookingByToken(token: string, viewerTimezone?: string) {
  const verified = verifyBookingManageToken(token);
  if (!verified.valid) {
    return { ok: false as const, reason: verified.reason };
  }

  const prisma = getPrisma();
  const booking = await prisma.booking.findFirst({
    where: {
      id: verified.payload.bookingId,
      orgId: verified.payload.orgId,
    },
    include: BOOKING_FULL_INCLUDE,
  });

  if (!booking) {
    return { ok: false as const, reason: "NOT_FOUND" as const };
  }

  const slots =
    booking.status === BookingStatus.CONFIRMED || booking.status === BookingStatus.RESCHEDULED
      ? await getRescheduleSlotsForBooking({
          orgId: booking.orgId,
          bookingId: booking.id,
          viewerTimezone: viewerTimezone || booking.prospectTimezone,
        })
      : {
          viewerTimezone: viewerTimezone || booking.prospectTimezone,
          durationMin: booking.campaign?.rules?.durationMin ?? 30,
          days: [],
        };

  return {
    ok: true as const,
    recipientRole: verified.payload.recipientRole,
    recipientEmail: verified.payload.recipientEmail,
    expiresAt: new Date(verified.payload.exp * 1000).toISOString(),
    booking: {
      id: booking.id,
      status: booking.status,
      startAt: booking.startAt.toISOString(),
      endAt: booking.endAt.toISOString(),
      prospectTimezone: booking.prospectTimezone,
      cancellationReason: booking.cancellationReason,
      campaignCode: booking.campaign?.code ?? "MEETING",
      campaignName: booking.campaign?.name ?? "Scheduled Session",
      clientName: booking.campaign?.client?.name ?? "TaRaj Global",
      colorId: booking.campaign?.colorId ?? 1,
      hostName: booking.host.name ?? booking.host.email,
      hostTimezone: booking.host.timezone,
      prospectName: booking.contact.name,
      roomUrl: buildBookingRoomUrl(booking.campaign?.code ?? "meeting", booking.id),
    },
    slots,
  };
}

export async function rescheduleBookingByToken(params: {
  token: string;
  newStartUtc: string;
  newEndUtc: string;
  reason?: string;
}) {
  const verified = verifyBookingManageToken(params.token, {
    requiredAction: "reschedule",
  });
  if (!verified.valid) {
    throw new AuthError(401, `Manage link is ${verified.reason.toLowerCase().replace("_", " ")}.`);
  }

  const prisma = getPrisma();
  const booking = await prisma.booking.findFirst({
    where: {
      id: verified.payload.bookingId,
      orgId: verified.payload.orgId,
    },
    include: BOOKING_FULL_INCLUDE,
  });
  if (!booking) throw new BookingNotFoundError();

  return performReschedule({
    booking,
    newStartAt: new Date(params.newStartUtc),
    newEndAt: new Date(params.newEndUtc),
    actorId: null,
    source: "email_link",
    actorLabel: `${verified.payload.recipientRole}:${verified.payload.recipientEmail}`,
    reason: params.reason,
  });
}

export async function cancelBookingByToken(params: {
  token: string;
  reason?: string;
}) {
  const verified = verifyBookingManageToken(params.token, {
    requiredAction: "cancel",
  });
  if (!verified.valid) {
    throw new AuthError(401, `Manage link is ${verified.reason.toLowerCase().replace("_", " ")}.`);
  }

  const prisma = getPrisma();
  const booking = await prisma.booking.findFirst({
    where: {
      id: verified.payload.bookingId,
      orgId: verified.payload.orgId,
    },
    include: BOOKING_FULL_INCLUDE,
  });
  if (!booking) throw new BookingNotFoundError();

  return performCancel({
    booking,
    actorId: null,
    source: "email_link",
    actorLabel: `${verified.payload.recipientRole}:${verified.payload.recipientEmail}`,
    reason: params.reason,
  });
}
