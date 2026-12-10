import {
  BookingStatus,
  ReminderRecipientRole,
  ReminderStatus,
  ReminderType,
} from "@prisma/client";
import { getPrisma } from "@/lib/db";
import {
  sendSingleBookingReminderEmail,
  type BookingEmailContext,
} from "@/features/emails/server/mailer";
import {
  computeReminderSchedule,
  isReminderDue,
} from "../lib/reminder-timing";

/**
 * Schedules idempotent 24h and 1h reminders for both prospect and rep.
 * Uses `skipDuplicates: true` against `@@unique([bookingId, reminderType, recipientRole, scheduledFor])`.
 */
export async function scheduleRemindersForBooking(params: {
  orgId: string;
  bookingId: string;
  startAtUtc: Date;
  prospectName: string;
  prospectEmail: string;
  prospectTimezone: string;
  repName: string;
  repEmail: string;
  repTimezone: string;
  nowUtc?: Date;
}): Promise<number> {
  const prisma = getPrisma();
  const planned = computeReminderSchedule({
    startAtUtc: params.startAtUtc,
    nowUtc: params.nowUtc ?? new Date(),
    recipients: [
      {
        role: "PROSPECT",
        email: params.prospectEmail,
        name: params.prospectName,
        timezone: params.prospectTimezone,
      },
      {
        role: "REP",
        email: params.repEmail,
        name: params.repName,
        timezone: params.repTimezone,
      },
    ],
  });

  if (planned.length === 0) return 0;

  const created = await prisma.bookingReminder.createMany({
    data: planned.map((p) => ({
      orgId: params.orgId,
      bookingId: params.bookingId,
      reminderType:
        p.reminderType === "REMINDER_24H"
          ? ReminderType.REMINDER_24H
          : ReminderType.REMINDER_1H,
      recipientRole:
        p.recipientRole === "PROSPECT"
          ? ReminderRecipientRole.PROSPECT
          : ReminderRecipientRole.REP,
      recipientEmail: p.recipientEmail,
      recipientTimezone: p.recipientTimezone,
      scheduledFor: p.scheduledFor,
      status: ReminderStatus.PENDING,
    })),
    skipDuplicates: true,
  });

  return created.count;
}

export async function skipPendingRemindersForBooking(
  orgId: string,
  bookingId: string,
): Promise<number> {
  const prisma = getPrisma();
  const res = await prisma.bookingReminder.updateMany({
    where: {
      orgId,
      bookingId,
      status: { in: [ReminderStatus.PENDING, ReminderStatus.FAILED] },
    },
    data: { status: ReminderStatus.SKIPPED },
  });
  return res.count;
}

/**
 * Idempotent reminder dispatcher invoked by /api/cron/reminders.
 * Atomically claims each due row (PENDING -> PROCESSING) before sending so
 * overlapping cron triggers can NEVER send duplicate emails.
 */
export async function processDueBookingReminders(
  nowUtc: Date = new Date(),
): Promise<{
  checked: number;
  claimed: number;
  sent: number;
  skipped: number;
  failed: number;
}> {
  const prisma = getPrisma();

  const candidates = await prisma.bookingReminder.findMany({
    where: {
      status: ReminderStatus.PENDING,
      scheduledFor: { lte: nowUtc },
    },
    orderBy: { scheduledFor: "asc" },
    take: 100,
    include: {
      booking: {
        include: {
          campaign: {
            include: { client: { select: { name: true } } },
          },
          host: {
            select: { name: true, email: true, timezone: true },
          },
          contact: {
            select: { name: true, email: true },
          },
        },
      },
    },
  });

  let claimed = 0;
  let sent = 0;
  let skipped = 0;
  let failed = 0;

  for (const row of candidates) {
    // Atomic claim: only one worker can transition PENDING -> PROCESSING
    const lock = await prisma.bookingReminder.updateMany({
      where: {
        id: row.id,
        status: ReminderStatus.PENDING,
      },
      data: {
        status: ReminderStatus.PROCESSING,
      },
    });
    if (lock.count === 0) continue;
    claimed += 1;

    const booking = row.booking;
    const due = isReminderDue({
      scheduledForUtc: row.scheduledFor,
      bookingStartAtUtc: booking.startAt,
      nowUtc,
    });

    if (booking.status !== BookingStatus.CONFIRMED || !due) {
      await prisma.bookingReminder.update({
        where: { id: row.id },
        data: { status: ReminderStatus.SKIPPED },
      });
      skipped += 1;
      continue;
    }

    const emailCtx: BookingEmailContext = {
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

    try {
      const result = await sendSingleBookingReminderEmail({
        ctx: emailCtx,
        reminderType: row.reminderType,
        recipientRole: row.recipientRole,
        recipientEmail: row.recipientEmail,
        recipientTimezone: row.recipientTimezone,
      });

      if (result.mode === "resend") {
        await prisma.bookingReminder.update({
          where: { id: row.id },
          data: {
            status: ReminderStatus.SENT,
            sentAt: new Date(),
            providerMessageId: result.id,
            lastError: null,
          },
        });
        sent += 1;
      } else {
        await prisma.bookingReminder.update({
          where: { id: row.id },
          data: {
            status: ReminderStatus.SKIPPED,
            providerMessageId: result.id,
            lastError: "Email delivery paused (Resend setup pending).",
          },
        });
        skipped += 1;
      }
    } catch (err) {
      await prisma.bookingReminder.update({
        where: { id: row.id },
        data: {
          status: ReminderStatus.FAILED,
          lastError: err instanceof Error ? err.message : "Reminder send failed",
        },
      });
      failed += 1;
    }
  }

  return {
    checked: candidates.length,
    claimed,
    sent,
    skipped,
    failed,
  };
}
