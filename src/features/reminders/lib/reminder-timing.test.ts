import { describe, expect, it } from "vitest";
import {
  computeReminderSchedule,
  formatRecipientMeetingTime,
  isReminderDue,
} from "./reminder-timing";

const RECIPIENTS = [
  {
    role: "PROSPECT" as const,
    email: "prospect@acme.com",
    name: "Jane Doe",
    timezone: "America/New_York",
  },
  {
    role: "REP" as const,
    email: "arjun.mehta@tarajglobal.io",
    name: "Arjun Mehta",
    timezone: "Asia/Kolkata",
  },
];

describe("Reminder scheduling & timezone formatting", () => {
  it("schedules both 24h and 1h reminders for prospect and rep when meeting is >24h away", () => {
    const nowUtc = new Date("2026-12-08T08:00:00Z");
    const startAtUtc = new Date("2026-12-10T14:00:00Z");

    const schedule = computeReminderSchedule({
      startAtUtc,
      nowUtc,
      recipients: RECIPIENTS,
    });

    expect(schedule).toHaveLength(4);
    const r24 = schedule.filter((s) => s.reminderType === "REMINDER_24H");
    const r1 = schedule.filter((s) => s.reminderType === "REMINDER_1H");
    expect(r24).toHaveLength(2);
    expect(r1).toHaveLength(2);
    expect(r24[0]?.scheduledFor.toISOString()).toBe("2026-12-09T14:00:00.000Z");
    expect(r1[0]?.scheduledFor.toISOString()).toBe("2026-12-10T13:00:00.000Z");
  });

  it("skips 24h reminder for short-notice bookings (3h ahead) and schedules only 1h", () => {
    const nowUtc = new Date("2026-12-10T11:00:00Z");
    const startAtUtc = new Date("2026-12-10T14:00:00Z");

    const schedule = computeReminderSchedule({
      startAtUtc,
      nowUtc,
      recipients: RECIPIENTS,
    });

    expect(schedule).toHaveLength(2);
    expect(schedule.every((s) => s.reminderType === "REMINDER_1H")).toBe(true);
    expect(schedule[0]?.scheduledFor.toISOString()).toBe("2026-12-10T13:00:00.000Z");
  });

  it("skips all reminders when booking starts in less than 1 hour", () => {
    const nowUtc = new Date("2026-12-10T13:20:00Z");
    const startAtUtc = new Date("2026-12-10T14:00:00Z");

    const schedule = computeReminderSchedule({
      startAtUtc,
      nowUtc,
      recipients: RECIPIENTS,
    });

    expect(schedule).toHaveLength(0);
  });

  it("formats the same UTC meeting accurately in each recipient's timezone across DST", () => {
    // 2026-06-15 14:00 UTC -> 10:00 AM EDT in New York, 7:30 PM IST in Kolkata
    const summerStart = new Date("2026-06-15T14:00:00Z");
    const summerEnd = new Date("2026-06-15T14:30:00Z");

    const nySummer = formatRecipientMeetingTime(summerStart, summerEnd, "America/New_York");
    const istSummer = formatRecipientMeetingTime(summerStart, summerEnd, "Asia/Kolkata");

    expect(nySummer.timeRangeLabel).toBe("10:00 AM – 10:30 AM");
    expect(istSummer.timeRangeLabel).toBe("7:30 PM – 8:00 PM");

    // 2026-12-15 14:00 UTC -> 9:00 AM EST in New York (standard time), still 7:30 PM IST in Kolkata
    const winterStart = new Date("2026-12-15T14:00:00Z");
    const winterEnd = new Date("2026-12-15T14:30:00Z");

    const nyWinter = formatRecipientMeetingTime(winterStart, winterEnd, "America/New_York");
    const istWinter = formatRecipientMeetingTime(winterStart, winterEnd, "Asia/Kolkata");

    expect(nyWinter.timeRangeLabel).toBe("9:00 AM – 9:30 AM");
    expect(istWinter.timeRangeLabel).toBe("7:30 PM – 8:00 PM");
  });

  it("marks reminders due only when scheduledFor <= now and booking has not yet started", () => {
    const bookingStart = new Date("2026-12-10T14:00:00Z");
    const scheduled1h = new Date("2026-12-10T13:00:00Z");

    expect(
      isReminderDue({
        scheduledForUtc: scheduled1h,
        bookingStartAtUtc: bookingStart,
        nowUtc: new Date("2026-12-10T12:59:59Z"),
      }),
    ).toBe(false);

    expect(
      isReminderDue({
        scheduledForUtc: scheduled1h,
        bookingStartAtUtc: bookingStart,
        nowUtc: new Date("2026-12-10T13:00:00Z"),
      }),
    ).toBe(true);

    // Past the booking start time -> do not send a stale reminder
    expect(
      isReminderDue({
        scheduledForUtc: scheduled1h,
        bookingStartAtUtc: bookingStart,
        nowUtc: new Date("2026-12-10T14:01:00Z"),
      }),
    ).toBe(false);
  });
});
