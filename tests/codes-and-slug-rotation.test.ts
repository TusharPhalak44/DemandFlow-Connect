import fs from "node:fs";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { getPrisma } from "@/lib/db";
import {
  campaignCodeSchema,
  clientCodeSchema,
  generateBookingSlug,
  generateNextCampaignCode,
  generateNextClientCode,
} from "@/features/clients/lib/codes";
import {
  resolveBookingSlug,
  rotateCampaignSlug,
} from "@/features/campaigns/server/campaign-service";
import type { SessionLike } from "@/features/auth/server/permissions";

if (!process.env.DATABASE_URL) {
  const envLocalPath = path.resolve(process.cwd(), ".env.local");
  if (fs.existsSync(envLocalPath) && typeof process.loadEnvFile === "function") {
    process.loadEnvFile(envLocalPath);
  }
}

describe("Client & Campaign code generation", () => {
  it("generates sequential 4-digit client codes starting from 1010", () => {
    expect(generateNextClientCode([])).toBe("1010");
    expect(generateNextClientCode(["1010", "1024", "1068"])).toBe("1069");
    expect(generateNextClientCode(["1010", "1068", "9999"])).toBe("1069");
    const allCodes = Array.from({ length: 8990 }, (_, i) => String(1010 + i));
    expect(() => generateNextClientCode(allCodes)).toThrow(/exhausted/i);
    expect(clientCodeSchema.safeParse("1010").success).toBe(true);
    expect(clientCodeSchema.safeParse("101").success).toBe(false);
  });

  it("generates sequential XXXX-NN campaign codes scoped to the client prefix", () => {
    expect(generateNextCampaignCode("1010", [])).toBe("1010-01");
    expect(generateNextCampaignCode("1010", ["1010-01", "1010-03", "1024-09"])).toBe("1010-04");
    expect(campaignCodeSchema.safeParse("1010-04").success).toBe(true);
    expect(campaignCodeSchema.safeParse("1010-4").success).toBe(false);
  });

  it("generates unique booking slugs anchored to the campaign code", () => {
    const slugA = generateBookingSlug("9999-01");
    const slugB = generateBookingSlug("9999-01");
    expect(slugA).toMatch(/^9999-01-[a-z2-9]{5}$/);
    expect(slugB).toMatch(/^9999-01-[a-z2-9]{5}$/);
    expect(slugA).not.toBe(slugB);
  });
});

describe.skipIf(!process.env.DATABASE_URL)(
  "Campaign booking slug rotation -> Link expired (Postgres integration)",
  () => {
    let originalSlug = "qa-9999-01-desk";
    let campaignId = "";

    afterAll(async () => {
      if (!campaignId) return;
      const prisma = getPrisma();
      await prisma.campaign.update({
        where: { id: campaignId },
        data: { bookingSlug: originalSlug },
      });
      await prisma.campaignSlugHistory.deleteMany({
        where: { campaignId },
      });
    });

    it("marks the previous booking slug as expired/rotated immediately upon rotation", async () => {
      const prisma = getPrisma();
      const org = await prisma.organization.findUniqueOrThrow({
        where: { slug: "taraj-global" },
      });
      const admin = await prisma.user.findUniqueOrThrow({
        where: { email: "qa-admin@example.test" },
      });
      const campaign = await prisma.campaign.findUniqueOrThrow({
        where: { bookingSlug: "qa-9999-01-desk" },
      });
      campaignId = campaign.id;
      originalSlug = campaign.bookingSlug;

      const adminSession: SessionLike = {
        user: {
          id: admin.id,
          orgId: org.id,
          role: "ADMIN",
          email: admin.email,
          name: admin.name ?? "QA Admin",
        },
      };

      const { bookingSlug: newSlug } = await rotateCampaignSlug(adminSession, campaign.id);
      expect(newSlug).not.toBe(originalSlug);

      const oldResolution = await resolveBookingSlug(originalSlug);
      expect(oldResolution.status).toBe("expired");
      if (oldResolution.status === "expired") {
        expect(oldResolution.reason).toBe("rotated");
        expect(oldResolution.campaignCode).toBe("9999-01");
      }

      const newResolution = await resolveBookingSlug(newSlug);
      expect(newResolution.status).toBe("active");
    });
  },
);
