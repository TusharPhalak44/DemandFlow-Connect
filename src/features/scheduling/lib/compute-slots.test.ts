import { describe, expect, it } from "vitest";
import { computeSlots, pickAssignedRep, type SlotEngineRules } from "./compute-slots";

const BASE_WORKING_HOURS = {
  mon: { enabled: true, start: "09:00", end: "12:00" },
  tue: { enabled: true, start: "09:00", end: "12:00" },
  wed: { enabled: true, start: "09:00", end: "12:00" },
  thu: { enabled: true, start: "09:00", end: "12:00" },
  fri: { enabled: true, start: "09:00", end: "12:00" },
  sat: { enabled: false, start: "09:00", end: "12:00" },
  sun: { enabled: false, start: "09:00", end: "12:00" },
};

function makeRules(overrides: Partial<SlotEngineRules> = {}): SlotEngineRules {
  return {
    durationMin: 30,
    bufferBefore: 0,
    bufferAfter: 0,
    minNoticeMin: 0,
    maxDaysAhead: 2,
    dailyCapPerRep: 8,
    workingHours: BASE_WORKING_HOURS,
    timezone: "Asia/Kolkata",
    blackoutDates: [],
    assignmentMode: "AGENT_PICKS",
    ...overrides,
  };
}

describe("computeSlots (Pure UTC Slot Engine)", () => {
  it("computes open slots honouring buffers, busy blocks, confirmed bookings, and active holds", () => {
    // Tue 2026-12-08 in Asia/Kolkata (UTC+5:30): 09:00 IST = 03:30Z, 12:00 IST = 06:30Z
    const nowUtc = new Date("2026-12-08T01:00:00.000Z"); // 06:30 IST
    const { slots } = computeSlots({
      rules: makeRules({
        maxDaysAhead: 0,
        bufferBefore: 15,
        bufferAfter: 15,
      }),
      reps: [{ id: "rep-1" }, { id: "rep-2" }],
      busyBlocks: [
        // rep-1 busy 09:30–10:00 IST (04:00Z–04:30Z) -> with 15m buffers blocks 09:00, 09:30, 10:00
        { userId: "rep-1", startAt: "2026-12-08T04:00:00.000Z", endAt: "2026-12-08T04:30:00.000Z" },
      ],
      existingBookings: [
        // rep-2 confirmed booking 11:00–11:30 IST (05:30Z–06:00Z)
        {
          hostUserId: "rep-2",
          startAt: "2026-12-08T05:30:00.000Z",
          endAt: "2026-12-08T06:00:00.000Z",
          status: "CONFIRMED",
        },
        // Cancelled booking must NOT block
        {
          hostUserId: "rep-2",
          startAt: "2026-12-08T03:30:00.000Z",
          endAt: "2026-12-08T04:00:00.000Z",
          status: "CANCELLED",
        },
      ],
      activeHolds: [
        // Active hold on rep-2 at 09:00–09:30 IST (03:30Z–04:00Z)
        {
          hostUserId: "rep-2",
          startAt: "2026-12-08T03:30:00.000Z",
          endAt: "2026-12-08T04:00:00.000Z",
          expiresAt: "2026-12-08T01:05:00.000Z",
        },
        // Expired hold must be ignored
        {
          hostUserId: "rep-1",
          startAt: "2026-12-08T05:30:00.000Z",
          endAt: "2026-12-08T06:00:00.000Z",
          expiresAt: "2026-12-08T00:59:00.000Z",
        },
      ],
      nowUtc,
      viewerTimezone: "Asia/Kolkata",
    });

    const byTime = new Map(slots.map((s) => [s.viewerStartLabel, s.repIds]));
    // 09:00 IST blocked for rep-1 (bufferAfter collides with 09:30 busy) & rep-2 (active hold)
    expect(byTime.get("09:00")).toBeUndefined();
    // 09:30 IST blocked for rep-1 (busy) & rep-2 (bufferBefore collides with 09:00 hold)
    expect(byTime.get("09:30")).toBeUndefined();
    // 10:00 IST blocked for rep-1 (bufferBefore collides with 09:30 busy), FREE for rep-2
    expect(byTime.get("10:00")).toEqual(["rep-2"]);
    // 10:30 IST FREE for rep-1, blocked for rep-2 (bufferAfter collides with 11:00 booking)
    expect(byTime.get("10:30")).toEqual(["rep-1"]);
    // 11:00 IST FREE for rep-1 (expired hold ignored), blocked for rep-2 (confirmed booking)
    expect(byTime.get("11:00")).toEqual(["rep-1"]);
    // 11:30 IST FREE for rep-1, blocked for rep-2 (bufferBefore collides with 11:00 booking)
    expect(byTime.get("11:30")).toEqual(["rep-1"]);
  });

  it("enforces minNoticeMin, dailyCapPerRep, and blackoutDates", () => {
    const nowUtc = new Date("2026-12-08T04:00:00.000Z"); // 09:30 IST
    const { slots } = computeSlots({
      rules: makeRules({
        minNoticeMin: 90, // earliest slot 11:00 IST (05:30Z)
        maxDaysAhead: 2,  // Tue 08, Wed 09 (blackout), Thu 10
        dailyCapPerRep: 1,
        blackoutDates: ["2026-12-09"],
      }),
      reps: [{ id: "rep-1" }, { id: "rep-2" }],
      busyBlocks: [],
      existingBookings: [
        // rep-1 already hit daily cap (1) on Tue Dec 8
        {
          hostUserId: "rep-1",
          startAt: "2026-12-08T02:00:00.000Z",
          endAt: "2026-12-08T02:30:00.000Z",
          status: "CONFIRMED",
        },
      ],
      activeHolds: [],
      nowUtc,
      viewerTimezone: "Asia/Kolkata",
    });

    const tueSlots = slots.filter((s) => s.viewerDateIso === "2026-12-08");
    const wedSlots = slots.filter((s) => s.viewerDateIso === "2026-12-09");
    const thuSlots = slots.filter((s) => s.viewerDateIso === "2026-12-10");

    // Min notice blocks 09:00..10:30 on Tue; dailyCap blocks rep-1 on Tue
    expect(tueSlots.map((s) => s.viewerStartLabel)).toEqual(["11:00", "11:30"]);
    expect(tueSlots.every((s) => s.repIds.join(",") === "rep-2")).toBe(true);
    // Wed Dec 9 is blacked out
    expect(wedSlots).toHaveLength(0);
    // Thu Dec 10 has both reps free across full 09:00..11:30
    expect(thuSlots).toHaveLength(6);
    expect(thuSlots[0]?.repIds).toEqual(["rep-1", "rep-2"]);
  });

  it("handles US Spring-Forward DST (America/New_York Mar 8, 2026) viewed by an India agent (Asia/Kolkata)", () => {
    // Fri Mar 6, 2026 = EST (UTC-5) -> 09:00 EST = 14:00Z = 19:30 IST
    // Sun Mar 8, 2026 = Spring Forward -> Mon Mar 9 = EDT (UTC-4) -> 09:00 EDT = 13:00Z = 18:30 IST
    const nowUtc = new Date("2026-03-06T08:00:00.000Z");
    const { slots } = computeSlots({
      rules: makeRules({
        timezone: "America/New_York",
        maxDaysAhead: 3, // Fri Mar 6 .. Mon Mar 9
        workingHours: {
          ...BASE_WORKING_HOURS,
          fri: { enabled: true, start: "09:00", end: "10:00" },
          mon: { enabled: true, start: "09:00", end: "10:00" },
        },
      }),
      reps: [{ id: "us-rep", timezone: "America/New_York" }],
      busyBlocks: [],
      existingBookings: [],
      activeHolds: [],
      nowUtc,
      viewerTimezone: "Asia/Kolkata",
    });

    const fri = slots.filter((s) => s.viewerDateIso === "2026-03-06");
    const mon = slots.filter((s) => s.viewerDateIso === "2026-03-09");

    expect(fri[0]?.startUtc).toBe("2026-03-06T14:00:00.000Z");
    expect(fri[0]?.viewerStartLabel).toBe("19:30");

    expect(mon[0]?.startUtc).toBe("2026-03-09T13:00:00.000Z");
    expect(mon[0]?.viewerStartLabel).toBe("18:30");
  });

  it("handles US Fall-Back DST (America/New_York Nov 1, 2026) viewed by an India agent (Asia/Kolkata)", () => {
    // Fri Oct 30, 2026 = EDT (UTC-4) -> 09:00 EDT = 13:00Z = 18:30 IST
    // Sun Nov 1, 2026 = Fall Back -> Mon Nov 2 = EST (UTC-5) -> 09:00 EST = 14:00Z = 19:30 IST
    const nowUtc = new Date("2026-10-30T08:00:00.000Z");
    const { slots } = computeSlots({
      rules: makeRules({
        timezone: "America/New_York",
        maxDaysAhead: 3,
        workingHours: {
          ...BASE_WORKING_HOURS,
          fri: { enabled: true, start: "09:00", end: "10:00" },
          mon: { enabled: true, start: "09:00", end: "10:00" },
        },
      }),
      reps: [{ id: "us-rep", timezone: "America/New_York" }],
      busyBlocks: [],
      existingBookings: [],
      activeHolds: [],
      nowUtc,
      viewerTimezone: "Asia/Kolkata",
    });

    const fri = slots.filter((s) => s.viewerDateIso === "2026-10-30");
    const mon = slots.filter((s) => s.viewerDateIso === "2026-11-02");

    expect(fri[0]?.startUtc).toBe("2026-10-30T13:00:00.000Z");
    expect(fri[0]?.viewerStartLabel).toBe("18:30");

    expect(mon[0]?.startUtc).toBe("2026-11-02T14:00:00.000Z");
    expect(mon[0]?.viewerStartLabel).toBe("19:30");
  });

  it("handles UK BST transition (Europe/London Mar 29, 2026) viewed in America/New_York", () => {
    // Fri Mar 27, 2026 = GMT (UTC+0) -> 09:00 GMT = 09:00Z = 05:00 EDT (US already on DST!)
    // Mon Mar 30, 2026 = BST (UTC+1) -> 09:00 BST = 08:00Z = 04:00 EDT
    const nowUtc = new Date("2026-03-27T05:00:00.000Z");
    const { slots } = computeSlots({
      rules: makeRules({
        timezone: "Europe/London",
        maxDaysAhead: 3,
        workingHours: {
          ...BASE_WORKING_HOURS,
          fri: { enabled: true, start: "09:00", end: "09:30" },
          mon: { enabled: true, start: "09:00", end: "09:30" },
        },
      }),
      reps: [{ id: "uk-rep", timezone: "Europe/London" }],
      busyBlocks: [],
      existingBookings: [],
      activeHolds: [],
      nowUtc,
      viewerTimezone: "America/New_York",
    });

    expect(slots[0]?.startUtc).toBe("2026-03-27T09:00:00.000Z");
    expect(slots[0]?.viewerStartLabel).toBe("05:00");
    expect(slots[1]?.startUtc).toBe("2026-03-30T08:00:00.000Z");
    expect(slots[1]?.viewerStartLabel).toBe("04:00");
  });

  it("selects reps accurately for AGENT_PICKS, LEAST_BOOKED, and weighted ROUND_ROBIN", () => {
    const reps = [
      { id: "r1", weight: 1, weeklyBookingsCount: 6 },
      { id: "r2", weight: 2, weeklyBookingsCount: 4 },
      { id: "r3", weight: 1, weeklyBookingsCount: 3 },
    ];
    expect(pickAssignedRep("AGENT_PICKS", reps, "r1").id).toBe("r1");
    expect(pickAssignedRep("LEAST_BOOKED", reps).id).toBe("r3");
    // Weighted load: r1=6/1=6, r2=4/2=2, r3=3/1=3 -> r2 wins
    expect(pickAssignedRep("ROUND_ROBIN", reps).id).toBe("r2");
  });
});
