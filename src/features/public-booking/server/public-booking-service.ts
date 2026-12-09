import crypto from "node:crypto";
import { addDays } from "date-fns";
import { BookingStatus, MeetingLocationType, Prisma } from "@prisma/client";
import { getPrisma } from "@/lib/db";
import { DEFAULT_WORKING_HOURS } from "@/features/campaigns/server/campaign-service";
import type { WorkingHoursMap } from "@/features/campaigns/lib/schemas";
import {
  createGoogleBookingEvent,
  getBusyForReps,
  recheckRepFreeBusyLive,
} from "@/features/calendar/server/calendar-service";
import {
  computeSlots,
  type ComputedSlotDay,
} from "@/features/scheduling/lib/compute-slots";
import {
  buildBookingManageUrl,
  createBookingManageToken,
} from "@/features/bookings/lib/manage-token";
import {
  buildBookingRoomUrl,
  isResendConfigured,
  sendBookingConfirmationEmails,
} from "@/features/emails/server/mailer";
import { buildBookingIcs } from "@/features/emails/lib/ics";
import { scheduleRemindersForBooking } from "@/features/reminders/server/reminder-service";
import { createNotificationsForUsers } from "@/features/notifications/server/notification-service";
import type { IntakeQuestionItem } from "@/features/meeting-types/lib/schemas";
import { isHoneypotTripped, validatePublicEmail } from "../lib/abuse-guard";
import {
  buildGoogleCalendarAddUrl,
  buildOutlookCalendarAddUrl,
} from "../lib/calendar-links";
import { buildBookedPostMessage } from "../lib/embed-snippets";
import { isTurnstileConfigured, verifyTurnstileToken } from "./turnstile";

const HOLD_TTL_MS = 5 * 60 * 1000; // 5 minutes

export class PublicBookingError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = "PublicBookingError";
  }
}

function parseQuestions(raw: unknown): IntakeQuestionItem[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (q): q is IntakeQuestionItem =>
      Boolean(q) &&
      typeof q === "object" &&
      typeof (q as IntakeQuestionItem).id === "string" &&
      typeof (q as IntakeQuestionItem).label === "string",
  );
}

function isUniqueOrOverlapViolation(err: unknown): boolean {
  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
    return true;
  }
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes("booking_no_overlap_per_host") ||
    msg.includes("23P01") ||
    msg.includes("exclusion constraint")
  );
}

export interface PublicRepProfileData {
  host: {
    id: string;
    name: string;
    title: string | null;
    username: string;
    publicBio: string | null;
    publicNoIndex: boolean;
    timezone: string;
    avatarColor: number;
    orgName: string;
  };
  meetingTypes: Array<{
    id: string;
    name: string;
    slug: string;
    description: string;
    durationMin: number;
    locationType: MeetingLocationType;
    locationDetails: string;
    colorId: number;
  }>;
}

export async function getPublicRepProfile(
  username: string,
): Promise<PublicRepProfileData | null> {
  const prisma = getPrisma();
  const normalized = username.trim().toLowerCase();
  const user = await prisma.user.findUnique({
    where: { username: normalized },
    include: {
      organization: { select: { name: true } },
      meetingTypes: {
        where: { active: true },
        orderBy: { durationMin: "asc" },
      },
    },
  });

  if (!user || !user.orgId || !user.username) return null;

  return {
    host: {
      id: user.id,
      name: user.name ?? user.email,
      title: user.title,
      username: user.username,
      publicBio: user.publicBio,
      publicNoIndex: user.publicNoIndex,
      timezone: user.timezone,
      avatarColor: user.avatarColor,
      orgName: user.organization?.name ?? "TaRaj Global",
    },
    meetingTypes: user.meetingTypes.map((mt) => ({
      id: mt.id,
      name: mt.name,
      slug: mt.slug,
      description: mt.description ?? "",
      durationMin: mt.durationMin,
      locationType: mt.locationType,
      locationDetails: mt.locationDetails ?? "",
      colorId: mt.colorId,
    })),
  };
}

export interface PublicMeetingBookingData {
  host: {
    id: string;
    name: string;
    title: string | null;
    username: string;
    publicBio: string | null;
    publicNoIndex: boolean;
    timezone: string;
    avatarColor: number;
    orgName: string;
  };
  meetingType: {
    id: string;
    name: string;
    slug: string;
    description: string;
    durationMin: number;
    locationType: MeetingLocationType;
    locationDetails: string;
    bufferBefore: number;
    bufferAfter: number;
    minNoticeMin: number;
    maxDaysAhead: number;
    dailyCap: number;
    colorId: number;
    intakeQuestions: IntakeQuestionItem[];
  };
  viewerTimezone: string;
  turnstileSiteKey: string | null;
  days: ComputedSlotDay[];
}

export async function getPublicMeetingTypeBookingData(params: {
  username: string;
  slug: string;
  viewerTimezone?: string;
  holdSessionId?: string;
}): Promise<PublicMeetingBookingData | null> {
  const prisma = getPrisma();
  const normalizedUsername = params.username.trim().toLowerCase();
  const normalizedSlug = params.slug.trim().toLowerCase();

  const user = await prisma.user.findUnique({
    where: { username: normalizedUsername },
    include: { organization: { select: { name: true } } },
  });
  if (!user || !user.orgId || !user.username) return null;

  const mt = await prisma.meetingType.findUnique({
    where: { userId_slug: { userId: user.id, slug: normalizedSlug } },
  });
  if (!mt || !mt.active) return null;

  const now = new Date();
  const horizonEnd = addDays(now, mt.maxDaysAhead + 2);
  const viewerTz = params.viewerTimezone?.trim() || user.timezone || "Asia/Kolkata";

  const [{ busyBlocks }, existingBookings, activeHolds] = await Promise.all([
    getBusyForReps(user.orgId, [user.id], now, horizonEnd),
    prisma.booking.findMany({
      where: {
        orgId: user.orgId,
        hostUserId: user.id,
        status: BookingStatus.CONFIRMED,
        endAt: { gt: now },
      },
      select: { hostUserId: true, startAt: true, endAt: true, status: true },
    }),
    prisma.slotHold.findMany({
      where: {
        orgId: user.orgId,
        hostUserId: user.id,
        expiresAt: { gt: now },
      },
      select: {
        hostUserId: true,
        startAt: true,
        endAt: true,
        expiresAt: true,
        heldByUserId: true,
        holdSessionId: true,
      },
    }),
  ]);

  const computed = computeSlots({
    nowUtc: now,
    viewerTimezone: viewerTz,
    excludeHoldSessionId: params.holdSessionId,
    rules: {
      durationMin: mt.durationMin,
      bufferBefore: mt.bufferBefore,
      bufferAfter: mt.bufferAfter,
      minNoticeMin: mt.minNoticeMin,
      maxDaysAhead: mt.maxDaysAhead,
      dailyCapPerRep: mt.dailyCap,
      workingHours:
        (mt.workingHours as WorkingHoursMap | null) ?? DEFAULT_WORKING_HOURS,
      timezone: user.timezone || "Asia/Kolkata",
      blackoutDates: (mt.blackoutDates as string[] | null) ?? [],
      assignmentMode: "AGENT_PICKS",
    },
    reps: [{ id: user.id, timezone: user.timezone || "Asia/Kolkata" }],
    busyBlocks,
    existingBookings,
    activeHolds,
  });

  return {
    host: {
      id: user.id,
      name: user.name ?? user.email,
      title: user.title,
      username: user.username,
      publicBio: user.publicBio,
      publicNoIndex: user.publicNoIndex,
      timezone: user.timezone,
      avatarColor: user.avatarColor,
      orgName: user.organization?.name ?? "TaRaj Global",
    },
    meetingType: {
      id: mt.id,
      name: mt.name,
      slug: mt.slug,
      description: mt.description ?? "",
      durationMin: mt.durationMin,
      locationType: mt.locationType,
      locationDetails: mt.locationDetails ?? "",
      bufferBefore: mt.bufferBefore,
      bufferAfter: mt.bufferAfter,
      minNoticeMin: mt.minNoticeMin,
      maxDaysAhead: mt.maxDaysAhead,
      dailyCap: mt.dailyCap,
      colorId: mt.colorId,
      intakeQuestions: parseQuestions(mt.intakeQuestions),
    },
    viewerTimezone: viewerTz,
    turnstileSiteKey: isTurnstileConfigured()
      ? process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY!.trim()
      : null,
    days: computed.days,
  };
}

export async function createPublicSlotHold(params: {
  username: string;
  slug: string;
  startUtc: string;
  endUtc: string;
  holdSessionId: string;
}) {
  const prisma = getPrisma();
  const user = await prisma.user.findUnique({
    where: { username: params.username.trim().toLowerCase() },
  });
  if (!user || !user.orgId) {
    throw new PublicBookingError(404, "Host profile not found.");
  }

  const mt = await prisma.meetingType.findUnique({
    where: {
      userId_slug: { userId: user.id, slug: params.slug.trim().toLowerCase() },
    },
  });
  if (!mt || !mt.active) {
    throw new PublicBookingError(404, "Meeting type is unavailable.");
  }

  const startAt = new Date(params.startUtc);
  const endAt = new Date(params.endUtc);
  const now = new Date();
  if (
    Number.isNaN(startAt.getTime()) ||
    Number.isNaN(endAt.getTime()) ||
    endAt <= startAt ||
    startAt <= now
  ) {
    throw new PublicBookingError(400, "Invalid time slot.");
  }

  const expiresAt = new Date(now.getTime() + HOLD_TTL_MS);

  try {
    const hold = await prisma.$transaction(async (tx) => {
      // Clean expired holds and this visitor's previous hold
      await tx.slotHold.deleteMany({
        where: {
          orgId: user.orgId!,
          OR: [
            { expiresAt: { lte: now } },
            { holdSessionId: params.holdSessionId },
          ],
        },
      });

      return tx.slotHold.create({
        data: {
          orgId: user.orgId!,
          meetingTypeId: mt.id,
          hostUserId: user.id,
          holdSessionId: params.holdSessionId,
          startAt,
          endAt,
          expiresAt,
        },
      });
    });

    return {
      holdId: hold.id,
      expiresAt: hold.expiresAt.toISOString(),
    };
  } catch (err) {
    if (isUniqueOrOverlapViolation(err)) {
      throw new PublicBookingError(
        409,
        "Someone else just selected this time slot. Please choose another available time.",
      );
    }
    throw err;
  }
}

export async function confirmPublicBooking(params: {
  username: string;
  slug: string;
  startUtc: string;
  endUtc: string;
  holdSessionId?: string;
  guestName: string;
  guestEmail: string;
  company?: string;
  notes?: string;
  intakeAnswers?: Record<string, unknown>;
  viewerTimezone?: string;
  honeypot?: string;
  turnstileToken?: string;
  remoteIp?: string;
}) {
  // 1. Abuse checks: Honeypot -> Email format/disposable -> Turnstile
  if (isHoneypotTripped(params.honeypot)) {
    throw new PublicBookingError(400, "Submission rejected.");
  }

  const emailCheck = validatePublicEmail(params.guestEmail);
  if (!emailCheck.ok) {
    throw new PublicBookingError(400, emailCheck.message);
  }

  const turnstile = await verifyTurnstileToken({
    token: params.turnstileToken,
    remoteIp: params.remoteIp,
  });
  if (!turnstile.ok) {
    throw new PublicBookingError(400, turnstile.error ?? "Human verification failed.");
  }

  const guestName = params.guestName.trim();
  if (guestName.length < 2) {
    throw new PublicBookingError(400, "Please enter your full name.");
  }

  const prisma = getPrisma();
  const user = await prisma.user.findUnique({
    where: { username: params.username.trim().toLowerCase() },
    include: { organization: { select: { name: true } } },
  });
  if (!user || !user.orgId || !user.username) {
    throw new PublicBookingError(404, "Host profile not found.");
  }

  const mt = await prisma.meetingType.findUnique({
    where: {
      userId_slug: { userId: user.id, slug: params.slug.trim().toLowerCase() },
    },
  });
  if (!mt || !mt.active) {
    throw new PublicBookingError(404, "Meeting type is no longer active.");
  }

  const startAt = new Date(params.startUtc);
  const endAt = new Date(params.endUtc);
  const now = new Date();
  if (
    Number.isNaN(startAt.getTime()) ||
    Number.isNaN(endAt.getTime()) ||
    endAt <= startAt ||
    startAt <= now
  ) {
    throw new PublicBookingError(400, "Selected time slot is no longer valid.");
  }

  // 2. Live Google Calendar free/busy re-check right before confirming
  const paddedStart = new Date(startAt.getTime() - mt.bufferBefore * 60_000);
  const paddedEnd = new Date(endAt.getTime() + mt.bufferAfter * 60_000);
  try {
    const live = await recheckRepFreeBusyLive({
      orgId: user.orgId,
      hostUserId: user.id,
      windowStartUtc: paddedStart,
      windowEndUtc: paddedEnd,
    });
    if (live.busy) {
      throw new PublicBookingError(
        409,
        `${user.name ?? "The host"} just became busy during this time. Please pick another slot.`,
      );
    }
  } catch (err) {
    if (err instanceof PublicBookingError) throw err;
    // Non-fatal if token was revoked; calendar-service marks REVOKED
  }

  const prospectTimezone = params.viewerTimezone?.trim() || "Asia/Kolkata";
  const orgId = user.orgId;

  // 3. Atomic Postgres transaction guarded by `booking_no_overlap_per_host` GiST exclusion
  let createdBooking;
  try {
    createdBooking = await prisma.$transaction(async (tx) => {
      const existingContact = await tx.contact.findFirst({
        where: { orgId, email: emailCheck.email },
      });

      const contact = existingContact
        ? await tx.contact.update({
            where: { id: existingContact.id },
            data: {
              name: guestName,
              company: params.company?.trim() || existingContact.company,
            },
          })
        : await tx.contact.create({
            data: {
              orgId,
              clientId: null,
              name: guestName,
              email: emailCheck.email,
              company: params.company?.trim() || null,
            },
          });

      const booking = await tx.booking.create({
        data: {
          orgId,
          campaignId: null,
          meetingTypeId: mt.id,
          hostUserId: user.id,
          bookedByUserId: null,
          contactId: contact.id,
          startAt,
          endAt,
          status: BookingStatus.CONFIRMED,
          prospectTimezone,
          intakeAnswers: {
            ...(params.intakeAnswers ?? {}),
            ...(params.notes?.trim() ? { Notes: params.notes.trim() } : {}),
            ...(params.company?.trim() ? { Company: params.company.trim() } : {}),
          },
          manageToken: crypto.randomBytes(16).toString("hex"),
        },
      });

      if (params.holdSessionId) {
        await tx.slotHold.deleteMany({
          where: { orgId, holdSessionId: params.holdSessionId },
        });
      }

      await tx.auditLog.create({
        data: {
          orgId,
          actorId: null,
          action: "booking.created",
          entity: "Booking",
          entityId: booking.id,
          details: {
            source: "public_page",
            meetingTypeSlug: mt.slug,
            meetingTypeName: mt.name,
            hostUserId: user.id,
            prospectEmail: emailCheck.email,
            startAt: startAt.toISOString(),
          },
        },
      });

      return booking;
    });
  } catch (err) {
    if (isUniqueOrOverlapViolation(err)) {
      throw new PublicBookingError(
        409,
        "This slot was just booked by someone else. Please pick another available time.",
      );
    }
    throw err;
  }

  // 4. Signed manage link + Google Calendar insert + Phase 2c Confirmation Email & Reminders
  const signedToken = createBookingManageToken({
    bookingId: createdBooking.id,
    orgId,
    action: "manage",
    recipientRole: "prospect",
    recipientEmail: emailCheck.email,
    bookingEndAt: endAt,
  });
  const manageUrl = buildBookingManageUrl(signedToken);
  const roomUrl = buildBookingRoomUrl(mt.slug, createdBooking.id);
  const locationSummary =
    mt.locationType === MeetingLocationType.GOOGLE_MEET
      ? mt.locationDetails || roomUrl
      : mt.locationDetails || mt.locationType;

  const googleResult = await createGoogleBookingEvent({
    orgId,
    hostUserId: user.id,
    summary: `${mt.name} — ${guestName}${params.company?.trim() ? ` (${params.company.trim()})` : ""}`,
    description: [
      `Booked via DemandFlow Connect (${user.organization?.name ?? "TaRaj Global"})`,
      `Meeting Type: ${mt.name}`,
      `Guest: ${guestName} <${emailCheck.email}>`,
      params.notes?.trim() ? `Notes: ${params.notes.trim()}` : null,
      `Location: ${locationSummary}`,
      `Reschedule / Cancel: ${manageUrl}`,
    ]
      .filter(Boolean)
      .join("\n"),
    startUtc: startAt,
    endUtc: endAt,
    prospectEmail: emailCheck.email,
  });

  if (googleResult.googleEventId) {
    await prisma.booking.update({
      where: { id: createdBooking.id },
      data: { googleEventId: googleResult.googleEventId },
    });
  }

  const hostName = user.name ?? user.email;
  let emailDelivered = false;
  try {
    await scheduleRemindersForBooking({
      orgId,
      bookingId: createdBooking.id,
      startAtUtc: startAt,
      prospectName: guestName,
      prospectEmail: emailCheck.email,
      prospectTimezone,
      repName: hostName,
      repEmail: user.email,
      repTimezone: user.timezone,
    });
    const sendResults = await sendBookingConfirmationEmails({
      bookingId: createdBooking.id,
      orgId,
      campaignCode: mt.slug.toUpperCase(),
      campaignName: mt.name,
      clientName: user.organization?.name ?? "TaRaj Global",
      hostName,
      hostEmail: user.email,
      hostTimezone: user.timezone,
      prospectName: guestName,
      prospectEmail: emailCheck.email,
      prospectTimezone,
      startAt,
      endAt,
      icsSequence: createdBooking.icsSequence,
    });
    emailDelivered =
      isResendConfigured() &&
      sendResults.some(
        (r) => r.status === "fulfilled" && r.value.mode === "resend",
      );
  } catch (mailErr) {
    console.error("[public-booking] email/reminder error:", mailErr);
  }

  await createNotificationsForUsers({
    orgId,
    userIds: [user.id],
    type: "NEW_BOOKING",
    title: `New booking: ${mt.name}`,
    body: `${guestName}${params.company ? ` (${params.company})` : ""} booked ${mt.name}.`,
    href: `/meetings?bookingId=${createdBooking.id}`,
  }).catch(() => null);

  const icsContent = buildBookingIcs({
    bookingId: createdBooking.id,
    method: "REQUEST",
    sequence: 0,
    startAtUtc: startAt,
    endAtUtc: endAt,
    summary: `${mt.name} with ${hostName}`,
    description: `DemandFlow Connect meeting.\nLocation: ${locationSummary}\nManage: ${manageUrl}`,
    location: locationSummary,
    organizerName: hostName,
    organizerEmail: user.email,
    attendeeName: guestName,
    attendeeEmail: emailCheck.email,
  });

  const calInput = {
    title: `${mt.name} with ${hostName}`,
    description: `Booked via DemandFlow Connect.\nLocation: ${locationSummary}\nManage / Reschedule: ${manageUrl}`,
    location: locationSummary,
    startAtUtc: startAt,
    endAtUtc: endAt,
  };

  return {
    bookingId: createdBooking.id,
    startAt: startAt.toISOString(),
    endAt: endAt.toISOString(),
    hostName,
    meetingTypeName: mt.name,
    locationSummary,
    roomUrl,
    manageUrl,
    emailDelivered,
    googleEventId: googleResult.googleEventId,
    googleCalendarUrl: buildGoogleCalendarAddUrl(calInput),
    outlookCalendarUrl: buildOutlookCalendarAddUrl(calInput),
    icsContent,
    icsFilename: `demandflow-${mt.slug}-${createdBooking.id.slice(0, 6)}.ics`,
    postMessage: buildBookedPostMessage({
      bookingId: createdBooking.id,
      username: user.username,
      meetingTypeSlug: mt.slug,
      meetingTypeName: mt.name,
      startAt: startAt.toISOString(),
      endAt: endAt.toISOString(),
      prospectName: guestName,
      prospectEmail: emailCheck.email,
      manageUrl,
    }),
  };
}
