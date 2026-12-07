import { formatInTimeZone } from "date-fns-tz";

export type ReminderKind = "REMINDER_24H" | "REMINDER_1H";
export type RecipientKind = "PROSPECT" | "REP";

export interface ReminderRecipient {
  role: RecipientKind;
  email: string;
  name: string;
  timezone: string;
}

export interface PlannedReminder {
  reminderType: ReminderKind;
  recipientRole: RecipientKind;
  recipientEmail: string;
  recipientTimezone: string;
  scheduledFor: Date;
}

const HOUR_MS = 60 * 60 * 1000;
const MIN_LEAD_BUFFER_MS = 5 * 60 * 1000; // Don't schedule reminders that are already within 5m of passing

/**
 * Pure schedule calculator for 24h and 1h booking reminders.
 * Skips any reminder window whose trigger time is already in the past
 * (for example, a meeting booked 3 hours ahead gets only the 1h reminder).
 */
export function computeReminderSchedule(params: {
  startAtUtc: Date;
  nowUtc: Date;
  recipients: ReminderRecipient[];
}): PlannedReminder[] {
  const offsets: Array<{ type: ReminderKind; offsetMs: number }> = [
    { type: "REMINDER_24H", offsetMs: 24 * HOUR_MS },
    { type: "REMINDER_1H", offsetMs: 1 * HOUR_MS },
  ];

  const planned: PlannedReminder[] = [];
  const thresholdMs = params.nowUtc.getTime() + MIN_LEAD_BUFFER_MS;

  for (const offset of offsets) {
    const triggerMs = params.startAtUtc.getTime() - offset.offsetMs;
    if (triggerMs < thresholdMs) continue;

    const scheduledFor = new Date(triggerMs);
    for (const recipient of params.recipients) {
      if (!recipient.email.trim()) continue;
      planned.push({
        reminderType: offset.type,
        recipientRole: recipient.role,
        recipientEmail: recipient.email.trim().toLowerCase(),
        recipientTimezone: normalizeTimezone(recipient.timezone),
        scheduledFor,
      });
    }
  }

  return planned;
}

export function normalizeTimezone(tz?: string | null): string {
  if (!tz) return "Asia/Kolkata";
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return tz;
  } catch {
    return "Asia/Kolkata";
  }
}

/**
 * Formats a UTC booking interval cleanly in a specific recipient's IANA timezone,
 * including DST-aware short timezone label (e.g., IST, EDT, EST, GMT, BST).
 */
export function formatRecipientMeetingTime(
  startAtUtc: Date,
  endAtUtc: Date,
  recipientTimezone: string,
): {
  dateLabel: string;
  timeRangeLabel: string;
  tzShort: string;
  fullLabel: string;
} {
  const tz = normalizeTimezone(recipientTimezone);
  const dateLabel = formatInTimeZone(startAtUtc, tz, "EEE, MMM d, yyyy");
  const startLabel = formatInTimeZone(startAtUtc, tz, "h:mm a");
  const endLabel = formatInTimeZone(endAtUtc, tz, "h:mm a");
  const tzShort = formatInTimeZone(startAtUtc, tz, "zzz");

  return {
    dateLabel,
    timeRangeLabel: `${startLabel} – ${endLabel}`,
    tzShort,
    fullLabel: `${dateLabel} · ${startLabel} – ${endLabel} (${tzShort}, ${tz})`,
  };
}

/**
 * Pure check for whether a scheduled reminder should fire now (used by cron & unit tests).
 */
export function isReminderDue(params: {
  scheduledForUtc: Date;
  bookingStartAtUtc: Date;
  nowUtc: Date;
}): boolean {
  const nowMs = params.nowUtc.getTime();
  return (
    params.scheduledForUtc.getTime() <= nowMs &&
    params.bookingStartAtUtc.getTime() > nowMs
  );
}
