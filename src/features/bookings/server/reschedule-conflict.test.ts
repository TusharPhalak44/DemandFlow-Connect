import { describe, expect, it } from "vitest";
import {
  checkRescheduleSlotConflicts,
  isPostgresBookingOverlapError,
} from "./lifecycle-service";

const NOW = new Date("2026-12-08T08:00:00Z");

describe("Reschedule availability & conflict detection", () => {
  it("allows shifting a booking slightly forward by excluding its own old slot and own Google busy block", () => {
    const res = checkRescheduleSlotConflicts({
      currentBookingId: "bk-1",
      currentStartAt: new Date("2026-12-10T10:00:00Z"),
      currentEndAt: new Date("2026-12-10T10:30:00Z"),
      hasGoogleEvent: true,
      newStartAt: new Date("2026-12-10T10:15:00Z"),
      newEndAt: new Date("2026-12-10T10:45:00Z"),
      bufferBeforeMin: 10,
      bufferAfterMin: 10,
      existingBookings: [
        {
          id: "bk-1",
          startAt: new Date("2026-12-10T10:00:00Z"),
          endAt: new Date("2026-12-10T10:30:00Z"),
        },
      ],
      activeHolds: [],
      busyBlocks: [
        // Exact Google busy block for bk-1 itself
        {
          startAt: new Date("2026-12-10T10:00:00Z"),
          endAt: new Date("2026-12-10T10:30:00Z"),
        },
      ],
      now: NOW,
    });

    expect(res).toEqual({ available: true });
  });

  it("rejects rescheduling into another confirmed booking or its buffer window", () => {
    const res = checkRescheduleSlotConflicts({
      currentBookingId: "bk-1",
      currentStartAt: new Date("2026-12-10T10:00:00Z"),
      currentEndAt: new Date("2026-12-10T10:30:00Z"),
      hasGoogleEvent: false,
      newStartAt: new Date("2026-12-10T11:25:00Z"), // Only 5m gap before bk-2 at 12:00, needs 10m buffer
      newEndAt: new Date("2026-12-10T11:55:00Z"),
      bufferBeforeMin: 10,
      bufferAfterMin: 10,
      existingBookings: [
        {
          id: "bk-2",
          startAt: new Date("2026-12-10T12:00:00Z"),
          endAt: new Date("2026-12-10T12:30:00Z"),
        },
      ],
      activeHolds: [],
      busyBlocks: [],
      now: NOW,
    });

    expect(res.available).toBe(false);
    if (!res.available) {
      expect(res.reason).toContain("confirmed booking");
    }
  });

  it("rejects rescheduling when another agent has an active unexpired hold", () => {
    const res = checkRescheduleSlotConflicts({
      currentBookingId: "bk-1",
      currentStartAt: new Date("2026-12-10T10:00:00Z"),
      currentEndAt: new Date("2026-12-10T10:30:00Z"),
      hasGoogleEvent: false,
      newStartAt: new Date("2026-12-10T14:00:00Z"),
      newEndAt: new Date("2026-12-10T14:30:00Z"),
      bufferBeforeMin: 10,
      bufferAfterMin: 10,
      existingBookings: [],
      activeHolds: [
        {
          startAt: new Date("2026-12-10T14:00:00Z"),
          endAt: new Date("2026-12-10T14:30:00Z"),
          expiresAt: new Date("2026-12-08T08:04:00Z"), // Active relative to NOW
        },
      ],
      busyBlocks: [],
      now: NOW,
    });

    expect(res.available).toBe(false);
    if (!res.available) {
      expect(res.reason).toContain("holds this slot");
    }
  });

  it("rejects rescheduling into a cached or live Google Calendar busy block", () => {
    const cachedBusy = checkRescheduleSlotConflicts({
      currentBookingId: "bk-1",
      currentStartAt: new Date("2026-12-10T10:00:00Z"),
      currentEndAt: new Date("2026-12-10T10:30:00Z"),
      hasGoogleEvent: false,
      newStartAt: new Date("2026-12-10T15:00:00Z"),
      newEndAt: new Date("2026-12-10T15:30:00Z"),
      bufferBeforeMin: 10,
      bufferAfterMin: 10,
      existingBookings: [],
      activeHolds: [],
      busyBlocks: [
        {
          startAt: new Date("2026-12-10T15:15:00Z"),
          endAt: new Date("2026-12-10T16:00:00Z"),
        },
      ],
      now: NOW,
    });
    expect(cachedBusy.available).toBe(false);

    const liveBusy = checkRescheduleSlotConflicts({
      currentBookingId: "bk-1",
      currentStartAt: new Date("2026-12-10T10:00:00Z"),
      currentEndAt: new Date("2026-12-10T10:30:00Z"),
      hasGoogleEvent: false,
      newStartAt: new Date("2026-12-10T16:00:00Z"),
      newEndAt: new Date("2026-12-10T16:30:00Z"),
      bufferBeforeMin: 10,
      bufferAfterMin: 10,
      existingBookings: [],
      activeHolds: [],
      busyBlocks: [],
      liveGoogleBusy: true,
      now: NOW,
    });
    expect(liveBusy.available).toBe(false);
  });

  it("recognizes PostgreSQL GiST booking_no_overlap_per_host exclusion constraint errors", () => {
    expect(
      isPostgresBookingOverlapError(
        new Error('conflicting key value violates exclusion constraint "booking_no_overlap_per_host"'),
      ),
    ).toBe(true);
    expect(isPostgresBookingOverlapError(new Error("SQLSTATE 23P01"))).toBe(true);
    expect(isPostgresBookingOverlapError(new Error("random network error"))).toBe(false);
  });
});
