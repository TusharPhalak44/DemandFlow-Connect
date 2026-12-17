import fs from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getPrisma } from "@/lib/db";
import { computeSlots, type SlotEngineRules } from "@/features/scheduling/lib/compute-slots";
import {
  confirmCampaignBooking,
  createCampaignSlotHold,
} from "@/features/scheduling/server/booking-service";
import type { SessionLike } from "@/features/auth/server/permissions";

if (!process.env.DATABASE_URL) {
  const envLocalPath = path.resolve(process.cwd(), ".env.local");
  if (fs.existsSync(envLocalPath) && typeof process.loadEnvFile === "function") {
    process.loadEnvFile(envLocalPath);
  }
}

const SEVEN_DAY_HOURS = {
  mon: { enabled: true, start: "09:00", end: "12:00" },
  tue: { enabled: true, start: "09:00", end: "12:00" },
  wed: { enabled: true, start: "09:00", end: "12:00" },
  thu: { enabled: true, start: "09:00", end: "12:00" },
  fri: { enabled: true, start: "09:00", end: "12:00" },
  sat: { enabled: true, start: "09:00", end: "12:00" },
  sun: { enabled: true, start: "09:00", end: "12:00" },
};

describe("Slot engine DST and 5-minute hold edge cases", () => {
  it("handles America/New_York Spring Forward DST transition accurately in UTC", () => {
    const rules: SlotEngineRules = {
      durationMin: 30,
      bufferBefore: 0,
      bufferAfter: 0,
      minNoticeMin: 0,
      maxDaysAhead: 2,
      dailyCapPerRep: 10,
      workingHours: SEVEN_DAY_HOURS,
      timezone: "America/New_York",
      blackoutDates: [],
      assignmentMode: "ROUND_ROBIN",
    };

    // Saturday March 7, 2026 (EST = UTC-5) -> Sunday March 8, 2026 (EDT = UTC-4)
    const { days } = computeSlots({
      rules,
      reps: [{ id: "rep-1" }],
      busyBlocks: [],
      existingBookings: [],
      activeHolds: [],
      nowUtc: new Date("2026-03-07T06:00:00Z"),
      viewerTimezone: "America/New_York",
    });

    const mar7 = days.find((d) => d.dateIso === "2026-03-07");
    const mar8 = days.find((d) => d.dateIso === "2026-03-08");
    expect(mar7).toBeDefined();
    expect(mar8).toBeDefined();
    // 09:00 EST = 14:00Z; 09:00 EDT = 13:00Z
    expect(mar7!.slots[0]!.startUtc).toBe("2026-03-07T14:00:00.000Z");
    expect(mar8!.slots[0]!.startUtc).toBe("2026-03-08T13:00:00.000Z");
  });

  it("handles America/New_York Fall Back DST transition accurately in UTC", () => {
    const rules: SlotEngineRules = {
      durationMin: 30,
      bufferBefore: 0,
      bufferAfter: 0,
      minNoticeMin: 0,
      maxDaysAhead: 2,
      dailyCapPerRep: 10,
      workingHours: SEVEN_DAY_HOURS,
      timezone: "America/New_York",
      blackoutDates: [],
      assignmentMode: "ROUND_ROBIN",
    };

    // Saturday Oct 31, 2026 (EDT = UTC-4) -> Sunday Nov 1, 2026 (EST = UTC-5)
    const { days } = computeSlots({
      rules,
      reps: [{ id: "rep-1" }],
      busyBlocks: [],
      existingBookings: [],
      activeHolds: [],
      nowUtc: new Date("2026-10-31T06:00:00Z"),
      viewerTimezone: "America/New_York",
    });

    const oct31 = days.find((d) => d.dateIso === "2026-10-31");
    const nov01 = days.find((d) => d.dateIso === "2026-11-01");
    expect(oct31!.slots[0]!.startUtc).toBe("2026-10-31T13:00:00.000Z");
    expect(nov01!.slots[0]!.startUtc).toBe("2026-11-01T14:00:00.000Z");
  });

  it("handles Europe/London GMT -> BST transition accurately", () => {
    const rules: SlotEngineRules = {
      durationMin: 30,
      bufferBefore: 0,
      bufferAfter: 0,
      minNoticeMin: 0,
      maxDaysAhead: 2,
      dailyCapPerRep: 10,
      workingHours: SEVEN_DAY_HOURS,
      timezone: "Europe/London",
      blackoutDates: [],
      assignmentMode: "ROUND_ROBIN",
    };

    // Sat March 28, 2026 (GMT = UTC+0) -> Sun March 29, 2026 (BST = UTC+1)
    const { days } = computeSlots({
      rules,
      reps: [{ id: "rep-1" }],
      busyBlocks: [],
      existingBookings: [],
      activeHolds: [],
      nowUtc: new Date("2026-03-28T05:00:00Z"),
      viewerTimezone: "Europe/London",
    });

    const mar28 = days.find((d) => d.dateIso === "2026-03-28");
    const mar29 = days.find((d) => d.dateIso === "2026-03-29");
    expect(mar28!.slots[0]!.startUtc).toBe("2026-03-28T09:00:00.000Z");
    expect(mar29!.slots[0]!.startUtc).toBe("2026-03-29T08:00:00.000Z");
  });

  it("treats holds older than 5 minutes as expired while blocking active holds for other agents", () => {
    const rules: SlotEngineRules = {
      durationMin: 30,
      bufferBefore: 0,
      bufferAfter: 0,
      minNoticeMin: 0,
      maxDaysAhead: 2,
      dailyCapPerRep: 10,
      workingHours: SEVEN_DAY_HOURS,
      timezone: "UTC",
      blackoutDates: [],
      assignmentMode: "ROUND_ROBIN",
    };

    const now = new Date("2026-05-01T08:00:00Z");
    const holdCreatedAt = new Date("2026-05-01T07:54:59Z");
    const expiredAt = new Date(holdCreatedAt.getTime() + 5 * 60_000); // 07:59:59Z <= now

    const activeHoldAt = new Date("2026-05-01T08:03:00Z"); // > now

    const { days } = computeSlots({
      rules,
      reps: [{ id: "rep-1" }],
      busyBlocks: [],
      existingBookings: [],
      activeHolds: [
        {
          hostUserId: "rep-1",
          startAt: "2026-05-01T09:00:00.000Z",
          endAt: "2026-05-01T09:30:00.000Z",
          expiresAt: expiredAt,
          heldByUserId: "agent-a",
        },
        {
          hostUserId: "rep-1",
          startAt: "2026-05-01T09:30:00.000Z",
          endAt: "2026-05-01T10:00:00.000Z",
          expiresAt: activeHoldAt,
          heldByUserId: "agent-a",
        },
      ],
      nowUtc: now,
      viewerTimezone: "UTC",
      excludeHoldsByUserId: "agent-b",
    });

    const slotStarts = days[0]!.slots.map((s) => s.startUtc);
    // 09:00 expired -> available again
    expect(slotStarts).toContain("2026-05-01T09:00:00.000Z");
    // 09:30 held by agent-a -> blocked for agent-b
    expect(slotStarts).not.toContain("2026-05-01T09:30:00.000Z");

    // Visible again for agent-a (holder)
    const ownView = computeSlots({
      rules,
      reps: [{ id: "rep-1" }],
      busyBlocks: [],
      existingBookings: [],
      activeHolds: [
        {
          hostUserId: "rep-1",
          startAt: "2026-05-01T09:30:00.000Z",
          endAt: "2026-05-01T10:00:00.000Z",
          expiresAt: activeHoldAt,
          heldByUserId: "agent-a",
        },
      ],
      nowUtc: now,
      viewerTimezone: "UTC",
      excludeHoldsByUserId: "agent-a",
    });
    expect(ownView.days[0]!.slots.map((s) => s.startUtc)).toContain(
      "2026-05-01T09:30:00.000Z",
    );
  });
});

describe.skipIf(!process.env.DATABASE_URL)(
  "Concurrent campaign booking & hold locking (Postgres integration)",
  () => {
    const createdBookingIds: string[] = [];
    const createdHoldIds: string[] = [];
    let qaRepId = "";
    let orgId = "";
    let campaignId = "";
    let agentSession: SessionLike;
    let adminSession: SessionLike;

    beforeAll(async () => {
      const prisma = getPrisma();
      const org = await prisma.organization.findUniqueOrThrow({
        where: { slug: "taraj-global" },
      });
      orgId = org.id;

      const campaign = await prisma.campaign.findUniqueOrThrow({
        where: { bookingSlug: "qa-9999-01-desk" },
      });
      campaignId = campaign.id;

      const [qaRep, qaAgent, qaAdmin] = await Promise.all([
        prisma.user.findUniqueOrThrow({ where: { email: "qa-rep@example.test" } }),
        prisma.user.findUniqueOrThrow({ where: { email: "qa-agent@example.test" } }),
        prisma.user.findUniqueOrThrow({ where: { email: "qa-admin@example.test" } }),
      ]);
      qaRepId = qaRep.id;

      agentSession = {
        user: {
          id: qaAgent.id,
          orgId,
          role: "AGENT",
          email: qaAgent.email,
          name: qaAgent.name ?? "QA Agent",
        },
      };
      adminSession = {
        user: {
          id: qaAdmin.id,
          orgId,
          role: "ADMIN",
          email: qaAdmin.email,
          name: qaAdmin.name ?? "QA Admin",
        },
      };
    });

    afterAll(async () => {
      const prisma = getPrisma();
      const testContacts = await prisma.contact.findMany({
        where: {
          orgId,
          email: { in: ["qa-race-1@example.test", "qa-race-2@example.test", "qa-hold-steal@example.test"] },
        },
        select: { id: true },
      });
      const testContactIds = testContacts.map((c) => c.id);
      const allBookingIds = new Set(createdBookingIds);
      if (testContactIds.length > 0) {
        const extraBookings = await prisma.booking.findMany({
          where: { contactId: { in: testContactIds } },
          select: { id: true },
        });
        for (const b of extraBookings) allBookingIds.add(b.id);
      }
      if (allBookingIds.size > 0) {
        const ids = Array.from(allBookingIds);
        await prisma.bookingReminder.deleteMany({
          where: { bookingId: { in: ids } },
        });
        await prisma.booking.deleteMany({
          where: { id: { in: ids } },
        });
      }
      if (createdHoldIds.length > 0) {
        await prisma.slotHold.deleteMany({
          where: { id: { in: createdHoldIds } },
        });
      }
      if (testContactIds.length > 0) {
        await prisma.contact.deleteMany({
          where: { id: { in: testContactIds } },
        });
      }
      await prisma.slotHold.deleteMany({
        where: { orgId, campaignId },
      });
    });

    it("two agents booking the exact same slot concurrently yield exactly ONE success and ONE rejection", async () => {
      // Pick a future slot 6 days out at 10:00 IST (04:30 UTC)
      const targetDay = new Date(Date.now() + 6 * 86_400_000);
      targetDay.setUTCHours(4, 30, 0, 0);
      const startUtc = targetDay.toISOString();
      const endUtc = new Date(targetDay.getTime() + 30 * 60_000).toISOString();

      const [resA, resB] = await Promise.allSettled([
        confirmCampaignBooking(agentSession, "qa-9999-01-desk", {
          startUtc,
          endUtc,
          hostUserId: qaRepId,
          prospectName: "qa_Race One",
          prospectEmail: "qa-race-1@example.test",
          company: "qa_Race Corp 1",
          phone: "",
          prospectTimezone: "Asia/Kolkata",
          intakeAnswers: { "qa_Company Size": "51-200", "qa_Primary Goal": "qa_Concurrency" },
          allowDuplicate: true,
        }),
        confirmCampaignBooking(adminSession, "qa-9999-01-desk", {
          startUtc,
          endUtc,
          hostUserId: qaRepId,
          prospectName: "qa_Race Two",
          prospectEmail: "qa-race-2@example.test",
          company: "qa_Race Corp 2",
          phone: "",
          prospectTimezone: "Asia/Kolkata",
          intakeAnswers: { "qa_Company Size": "51-200", "qa_Primary Goal": "qa_Concurrency" },
          allowDuplicate: true,
        }),
      ]);

      const results = [resA, resB];
      const successes = results.filter(
        (r) => r.status === "fulfilled" && r.value.status === "confirmed",
      );
      const rejections = results.filter((r) => r.status === "rejected");

      for (const s of successes) {
        if (s.status === "fulfilled" && s.value.status === "confirmed") {
          createdBookingIds.push(s.value.booking.id);
        }
      }

      expect(successes).toHaveLength(1);
      expect(rejections).toHaveLength(1);
    });

    it("rejects confirming a slot on AGENT_PICKS when another agent holds an active unexpired lock", async () => {
      const targetDay = new Date(Date.now() + 7 * 86_400_000);
      targetDay.setUTCHours(5, 30, 0, 0);
      const startUtc = targetDay.toISOString();
      const endUtc = new Date(targetDay.getTime() + 30 * 60_000).toISOString();

      const hold = await createCampaignSlotHold(adminSession, "qa-9999-01-desk", {
        startUtc,
        endUtc,
        hostUserId: qaRepId,
      });
      createdHoldIds.push(hold.holdId);

      await expect(
        confirmCampaignBooking(agentSession, "qa-9999-01-desk", {
          startUtc,
          endUtc,
          hostUserId: qaRepId,
          prospectName: "qa_Hold Contender",
          prospectEmail: "qa-hold-steal@example.test",
          company: "qa_Hold Test Co",
          phone: "",
          prospectTimezone: "Asia/Kolkata",
          intakeAnswers: { "qa_Company Size": "1-50", "qa_Primary Goal": "qa_Hold check" },
          allowDuplicate: true,
        }),
      ).rejects.toThrow();
    });
  },
);
