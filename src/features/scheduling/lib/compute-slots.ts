import { addDays, format } from "date-fns";
import { fromZonedTime, toZonedTime } from "date-fns-tz";
import type { WorkingHoursMap } from "@/features/campaigns/lib/schemas";

export interface SlotEngineRules {
  durationMin: number;
  bufferBefore: number;
  bufferAfter: number;
  minNoticeMin: number;
  maxDaysAhead: number;
  dailyCapPerRep: number;
  workingHours: WorkingHoursMap;
  timezone: string;
  blackoutDates: string[];
  assignmentMode: "ROUND_ROBIN" | "LEAST_BOOKED" | "AGENT_PICKS";
}

export interface SlotEngineRep {
  id: string;
  timezone?: string;
  weight?: number;
  weeklyBookingsCount?: number;
}

export interface TimeIntervalInput {
  userId: string;
  startAt: Date | string;
  endAt: Date | string;
}

export interface BookingIntervalInput {
  hostUserId: string;
  startAt: Date | string;
  endAt: Date | string;
  status: string;
}

export interface HoldIntervalInput {
  hostUserId: string;
  startAt: Date | string;
  endAt: Date | string;
  expiresAt: Date | string;
  heldByUserId?: string | null;
  holdSessionId?: string | null;
}

export interface ComputedSlot {
  id: string;
  startUtc: string;
  endUtc: string;
  viewerDateIso: string;
  viewerStartLabel: string;
  viewerEndLabel: string;
  period: "Morning" | "Afternoon" | "Evening";
  repIds: string[];
}

export interface ComputedSlotDay {
  dateIso: string;
  weekday: string;
  dayNum: string;
  monthShort: string;
  openSlotsCount: number;
  density: number;
  slots: ComputedSlot[];
}

export interface ComputeSlotsInput {
  rules: SlotEngineRules;
  reps: SlotEngineRep[];
  busyBlocks: TimeIntervalInput[];
  existingBookings: BookingIntervalInput[];
  activeHolds: HoldIntervalInput[];
  nowUtc: Date;
  viewerTimezone?: string;
  /** Optional: allow an agent's own active hold to remain selectable by that same agent */
  excludeHoldsByUserId?: string;
  /** Optional: allow an external visitor's own active hold session to remain selectable */
  excludeHoldSessionId?: string;
}

const WEEKDAY_KEYS: (keyof WorkingHoursMap)[] = [
  "sun",
  "mon",
  "tue",
  "wed",
  "thu",
  "fri",
  "sat",
];

function toMs(d: Date | string): number {
  return d instanceof Date ? d.getTime() : new Date(d).getTime();
}

function overlaps(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && bStart < aEnd;
}

function getPeriod(hour: number): "Morning" | "Afternoon" | "Evening" {
  if (hour < 12) return "Morning";
  if (hour < 17) return "Afternoon";
  return "Evening";
}

/**
 * Pure, deterministic UTC availability engine.
 *
 * All interval math runs in UTC epoch milliseconds:
 * working hours (converted from campaign timezone to UTC via date-fns-tz)
 *   − Google Calendar busyBlocks
 *   − confirmed Bookings
 *   − unexpired SlotHolds
 *   − bufferBefore / bufferAfter
 * with minNoticeMin, maxDaysAhead, dailyCapPerRep, and blackoutDates enforced.
 *
 * Output slots carry canonical ISO UTC timestamps plus labels formatted in `viewerTimezone`.
 */
export function computeSlots(input: ComputeSlotsInput): {
  slots: ComputedSlot[];
  days: ComputedSlotDay[];
} {
  const {
    rules,
    reps,
    busyBlocks,
    existingBookings,
    activeHolds,
    nowUtc,
    excludeHoldsByUserId,
    excludeHoldSessionId,
  } = input;

  const viewerTz = input.viewerTimezone?.trim() || rules.timezone;
  const nowMs = nowUtc.getTime();
  const minStartMs = nowMs + Math.max(0, rules.minNoticeMin) * 60_000;
  const durationMs = Math.max(5, rules.durationMin) * 60_000;
  const bufferBeforeMs = Math.max(0, rules.bufferBefore) * 60_000;
  const bufferAfterMs = Math.max(0, rules.bufferAfter) * 60_000;
  const blackoutSet = new Set(rules.blackoutDates);

  if (reps.length === 0) {
    return { slots: [], days: [] };
  }

  // Group busy intervals by rep in UTC ms
  const busyByRep = new Map<string, Array<{ start: number; end: number }>>();
  for (const rep of reps) {
    busyByRep.set(rep.id, []);
  }

  for (const block of busyBlocks) {
    const list = busyByRep.get(block.userId);
    if (!list) continue;
    const start = toMs(block.startAt);
    const end = toMs(block.endAt);
    if (end > start) list.push({ start, end });
  }

  // Confirmed bookings block the rep AND count toward rep's local-day dailyCapPerRep
  const dailyBookingCounts = new Map<string, number>(); // key: `${repId}:${YYYY-MM-DD}`
  for (const booking of existingBookings) {
    if (booking.status !== "CONFIRMED") continue;
    const list = busyByRep.get(booking.hostUserId);
    if (!list) continue;
    const start = toMs(booking.startAt);
    const end = toMs(booking.endAt);
    if (end > start) {
      list.push({ start, end });
      const rep = reps.find((r) => r.id === booking.hostUserId);
      const repTz = rep?.timezone || rules.timezone;
      const repLocalDate = format(toZonedTime(new Date(start), repTz), "yyyy-MM-dd");
      const key = `${booking.hostUserId}:${repLocalDate}`;
      dailyBookingCounts.set(key, (dailyBookingCounts.get(key) ?? 0) + 1);
    }
  }

  // Unexpired holds block the held rep
  for (const hold of activeHolds) {
    if (toMs(hold.expiresAt) <= nowMs) continue;
    if (excludeHoldsByUserId && hold.heldByUserId === excludeHoldsByUserId) continue;
    if (excludeHoldSessionId && hold.holdSessionId === excludeHoldSessionId) continue;
    const list = busyByRep.get(hold.hostUserId);
    if (!list) continue;
    const start = toMs(hold.startAt);
    const end = toMs(hold.endAt);
    if (end > start) list.push({ start, end });
  }

  // Determine the start local calendar date in rules.timezone
  const zonedNow = toZonedTime(nowUtc, rules.timezone);
  const startLocalMidnight = new Date(
    zonedNow.getFullYear(),
    zonedNow.getMonth(),
    zonedNow.getDate(),
    12,
    0,
    0,
  );

  const slots: ComputedSlot[] = [];
  const maxDayOffset = Math.max(0, rules.maxDaysAhead);

  for (let offset = 0; offset <= maxDayOffset; offset += 1) {
    const localRef = addDays(startLocalMidnight, offset);
    const campaignDateIso = format(localRef, "yyyy-MM-dd");
    if (blackoutSet.has(campaignDateIso)) continue;

    const weekdayKey = WEEKDAY_KEYS[localRef.getDay()]!;
    const dayRule = rules.workingHours[weekdayKey];
    if (!dayRule || !dayRule.enabled) continue;

    // Convert campaign local working hours into exact UTC timestamps (DST-safe)
    const windowStartUtc = fromZonedTime(`${campaignDateIso}T${dayRule.start}:00`, rules.timezone);
    const windowEndUtc = fromZonedTime(`${campaignDateIso}T${dayRule.end}:00`, rules.timezone);
    const windowStartMs = windowStartUtc.getTime();
    const windowEndMs = windowEndUtc.getTime();
    if (windowEndMs <= windowStartMs) continue;

    for (
      let slotStartMs = windowStartMs;
      slotStartMs + durationMs <= windowEndMs;
      slotStartMs += durationMs
    ) {
      const slotEndMs = slotStartMs + durationMs;
      if (slotStartMs < minStartMs) continue;

      // Buffered window must remain clear of all busy intervals for a rep to be free
      const paddedStart = slotStartMs - bufferBeforeMs;
      const paddedEnd = slotEndMs + bufferAfterMs;

      const freeRepIds: string[] = [];
      for (const rep of reps) {
        const repTz = rep.timezone || rules.timezone;
        const repLocalDate = format(toZonedTime(new Date(slotStartMs), repTz), "yyyy-MM-dd");
        const repBookingsToday = dailyBookingCounts.get(`${rep.id}:${repLocalDate}`) ?? 0;
        if (repBookingsToday >= rules.dailyCapPerRep) continue;

        const intervals = busyByRep.get(rep.id) ?? [];
        const hasConflict = intervals.some((iv) =>
          overlaps(paddedStart, paddedEnd, iv.start, iv.end),
        );
        if (!hasConflict) {
          freeRepIds.push(rep.id);
        }
      }

      if (freeRepIds.length === 0) continue;

      const startDate = new Date(slotStartMs);
      const endDate = new Date(slotEndMs);
      const viewerStart = toZonedTime(startDate, viewerTz);
      const viewerEnd = toZonedTime(endDate, viewerTz);

      slots.push({
        id: startDate.toISOString(),
        startUtc: startDate.toISOString(),
        endUtc: endDate.toISOString(),
        viewerDateIso: format(viewerStart, "yyyy-MM-dd"),
        viewerStartLabel: format(viewerStart, "HH:mm"),
        viewerEndLabel: format(viewerEnd, "HH:mm"),
        period: getPeriod(viewerStart.getHours()),
        repIds: freeRepIds,
      });
    }
  }

  // Group into viewer-timezone days with normalized availability density bars
  const dayMap = new Map<string, ComputedSlot[]>();
  for (const slot of slots) {
    const arr = dayMap.get(slot.viewerDateIso) ?? [];
    arr.push(slot);
    dayMap.set(slot.viewerDateIso, arr);
  }

  const maxSlotsInAnyDay = Math.max(
    1,
    ...Array.from(dayMap.values()).map((arr) => arr.length),
  );

  const days: ComputedSlotDay[] = Array.from(dayMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([dateIso, daySlots]) => {
      const sampleDate = toZonedTime(new Date(daySlots[0]!.startUtc), viewerTz);
      return {
        dateIso,
        weekday: format(sampleDate, "EEE"),
        dayNum: format(sampleDate, "dd"),
        monthShort: format(sampleDate, "MMM"),
        openSlotsCount: daySlots.length,
        density: Math.min(1, Math.max(0.12, daySlots.length / maxSlotsInAnyDay)),
        slots: daySlots,
      };
    });

  return { slots, days };
}

/**
 * Selects which free rep receives a booking based on the campaign assignment mode.
 */
export function pickAssignedRep(
  assignmentMode: SlotEngineRules["assignmentMode"],
  freeReps: SlotEngineRep[],
  preferredRepId?: string | null,
): SlotEngineRep {
  if (freeReps.length === 0) {
    throw new Error("No available reps for this slot.");
  }

  if (assignmentMode === "AGENT_PICKS" && preferredRepId) {
    const match = freeReps.find((r) => r.id === preferredRepId);
    if (match) return match;
  }

  if (assignmentMode === "LEAST_BOOKED") {
    return [...freeReps].sort(
      (a, b) => (a.weeklyBookingsCount ?? 0) - (b.weeklyBookingsCount ?? 0),
    )[0]!;
  }

  // ROUND_ROBIN weighted by inverse load (bookings / weight)
  return [...freeReps].sort((a, b) => {
    const scoreA = (a.weeklyBookingsCount ?? 0) / Math.max(1, a.weight ?? 1);
    const scoreB = (b.weeklyBookingsCount ?? 0) / Math.max(1, b.weight ?? 1);
    return scoreA - scoreB;
  })[0]!;
}
