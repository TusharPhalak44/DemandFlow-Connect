import { describe, expect, it } from "vitest";
import { computeSlots, type SlotEngineRules } from "@/features/scheduling/lib/compute-slots";

const MON_FRI_HOURS = {
  mon: { enabled: true, start: "09:00", end: "17:00" },
  tue: { enabled: true, start: "09:00", end: "17:00" },
  wed: { enabled: true, start: "09:00", end: "17:00" },
  thu: { enabled: true, start: "09:00", end: "17:00" },
  fri: { enabled: true, start: "09:00", end: "17:00" },
  sat: { enabled: false, start: "09:00", end: "13:00" },
  sun: { enabled: false, start: "09:00", end: "13:00" },
};

const BASE_RULES: SlotEngineRules = {
  durationMin: 30,
  bufferBefore: 10,
  bufferAfter: 10,
  minNoticeMin: 60,
  maxDaysAhead: 5,
  dailyCapPerRep: 8,
  workingHours: MON_FRI_HOURS,
  timezone: "Asia/Kolkata",
  blackoutDates: [],
  assignmentMode: "AGENT_PICKS",
};

describe("Public booking slot rendering across viewer timezones", () => {
  it("renders identical UTC instants accurately across India IST, US Eastern, UK London, and Australia Sydney", () => {
    // Tue 2026-12-08 02:00 UTC -> 07:30 IST (before 09:00 IST working hours start)
    const nowUtc = new Date("2026-12-08T02:00:00Z");

    const ist = computeSlots({
      rules: BASE_RULES,
      reps: [{ id: "rep-arjun", timezone: "Asia/Kolkata" }],
      busyBlocks: [],
      existingBookings: [],
      activeHolds: [],
      nowUtc,
      viewerTimezone: "Asia/Kolkata",
    });

    const ny = computeSlots({
      rules: BASE_RULES,
      reps: [{ id: "rep-arjun", timezone: "Asia/Kolkata" }],
      busyBlocks: [],
      existingBookings: [],
      activeHolds: [],
      nowUtc,
      viewerTimezone: "America/New_York",
    });

    const london = computeSlots({
      rules: BASE_RULES,
      reps: [{ id: "rep-arjun", timezone: "Asia/Kolkata" }],
      busyBlocks: [],
      existingBookings: [],
      activeHolds: [],
      nowUtc,
      viewerTimezone: "Europe/London",
    });

    const sydney = computeSlots({
      rules: BASE_RULES,
      reps: [{ id: "rep-arjun", timezone: "Asia/Kolkata" }],
      busyBlocks: [],
      existingBookings: [],
      activeHolds: [],
      nowUtc,
      viewerTimezone: "Australia/Sydney",
    });

    // Exact same UTC slots count & first UTC instant regardless of viewer timezone!
    expect(ist.slots.length).toBeGreaterThan(0);
    expect(ny.slots.length).toBe(ist.slots.length);
    expect(london.slots.length).toBe(ist.slots.length);
    expect(sydney.slots.length).toBe(ist.slots.length);

    // 09:00 IST = 03:30 UTC
    expect(ist.slots[0]?.startUtc).toBe("2026-12-08T03:30:00.000Z");
    expect(ist.slots[0]?.viewerStartLabel).toBe("09:00");
    // 03:30 UTC in New York (EST, UTC-5) = Dec 7 at 22:30!
    expect(ny.slots[0]?.viewerDateIso).toBe("2026-12-07");
    expect(ny.slots[0]?.viewerStartLabel).toBe("22:30");
    // 03:30 UTC in London (GMT, UTC+0) = Dec 8 at 03:30
    expect(london.slots[0]?.viewerStartLabel).toBe("03:30");
    // 03:30 UTC in Sydney (AEDT, UTC+11) = Dec 8 at 14:30
    expect(sydney.slots[0]?.viewerStartLabel).toBe("14:30");
  });

  it("excludes external public SlotHolds for the same rep so visitors cannot double-book", () => {
    const nowUtc = new Date("2026-12-08T02:00:00Z");
    const result = computeSlots({
      rules: BASE_RULES,
      reps: [{ id: "rep-arjun", timezone: "Asia/Kolkata" }],
      busyBlocks: [],
      existingBookings: [],
      activeHolds: [
        {
          hostUserId: "rep-arjun",
          startAt: "2026-12-08T03:30:00.000Z", // 09:00–09:30 IST held by another visitor
          endAt: "2026-12-08T04:00:00.000Z",
          expiresAt: "2026-12-08T02:05:00.000Z",
        },
      ],
      nowUtc,
      viewerTimezone: "Asia/Kolkata",
    });

    expect(result.slots.some((s) => s.startUtc === "2026-12-08T03:30:00.000Z")).toBe(false);
    // 09:30–10:00 IST is also blocked by 10-min bufferAfter!
    expect(result.slots.some((s) => s.startUtc === "2026-12-08T04:00:00.000Z")).toBe(false);
    // 10:00–10:30 IST is open
    expect(result.slots.some((s) => s.startUtc === "2026-12-08T04:30:00.000Z")).toBe(true);
  });
});
