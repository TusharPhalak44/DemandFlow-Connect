import { describe, expect, it } from "vitest";
import {
  campaignCodeSchema,
  clientCodeSchema,
  generateBookingSlug,
  generateNextCampaignCode,
  generateNextClientCode,
} from "./codes";

describe("Client & Campaign Code Helpers", () => {
  it("validates strict 4-digit client codes", () => {
    expect(clientCodeSchema.safeParse("1010").success).toBe(true);
    expect(clientCodeSchema.safeParse("0042").success).toBe(true);
    expect(clientCodeSchema.safeParse("101").success).toBe(false);
    expect(clientCodeSchema.safeParse("10A0").success).toBe(false);
    expect(clientCodeSchema.safeParse("10100").success).toBe(false);
  });

  it("auto-generates next sequential 4-digit client code", () => {
    expect(generateNextClientCode([])).toBe("1010");
    expect(generateNextClientCode(["1010", "1024", "1042"])).toBe("1043");
  });

  it("generates sequential campaign codes per client (e.g. 1010-01, 1010-02)", () => {
    expect(generateNextCampaignCode("1010", [])).toBe("1010-01");
    expect(generateNextCampaignCode("1010", ["1010-01", "1024-01", "1024-02"])).toBe("1010-02");
    expect(generateNextCampaignCode("1010", ["1010-01", "1010-09"])).toBe("1010-10");
  });

  it("generates unguessable campaign booking slugs with 5-char suffix", () => {
    const slugA = generateBookingSlug("1010-02");
    const slugB = generateBookingSlug("1010-02");
    expect(slugA).toMatch(/^1010-02-[a-z0-9]{5}$/);
    expect(slugB).toMatch(/^1010-02-[a-z0-9]{5}$/);
    expect(campaignCodeSchema.safeParse("1010-02").success).toBe(true);
    expect(slugA).not.toBe(slugB);
  });
});
