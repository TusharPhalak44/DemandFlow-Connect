import { describe, expect, it } from "vitest";
import {
  createBookingManageToken,
  verifyBookingManageToken,
} from "./manage-token";

const TEST_SECRET = "test-secret-for-demandflow-connect-tokens-32chars";

describe("Signed expiring booking manage tokens", () => {
  it("creates and verifies a valid token round-trip", () => {
    const now = new Date("2026-12-08T10:00:00Z");
    const bookingEnd = new Date("2026-12-10T11:00:00Z");

    const token = createBookingManageToken(
      {
        bookingId: "bk-101",
        orgId: "org-taraj",
        action: "manage",
        recipientRole: "prospect",
        recipientEmail: "Prospect@Example.COM",
        bookingEndAt: bookingEnd,
        now,
      },
      TEST_SECRET,
    );

    const verified = verifyBookingManageToken(token, {
      now: new Date("2026-12-09T10:00:00Z"),
      secret: TEST_SECRET,
    });

    expect(verified.valid).toBe(true);
    if (verified.valid) {
      expect(verified.payload.bookingId).toBe("bk-101");
      expect(verified.payload.orgId).toBe("org-taraj");
      expect(verified.payload.recipientEmail).toBe("prospect@example.com");
      expect(verified.payload.recipientRole).toBe("prospect");
    }
  });

  it("rejects expired tokens", () => {
    const now = new Date("2026-12-08T10:00:00Z");
    const expiresAt = new Date("2026-12-09T10:00:00Z");

    const token = createBookingManageToken(
      {
        bookingId: "bk-102",
        orgId: "org-taraj",
        recipientRole: "prospect",
        recipientEmail: "a@b.com",
        expiresAt,
        now,
      },
      TEST_SECRET,
    );

    const res = verifyBookingManageToken(token, {
      now: new Date("2026-12-09T10:00:01Z"),
      secret: TEST_SECRET,
    });

    expect(res).toEqual({ valid: false, reason: "EXPIRED" });
  });

  it("rejects tampered payloads or invalid signatures", () => {
    const now = new Date("2026-12-08T10:00:00Z");
    const token = createBookingManageToken(
      {
        bookingId: "bk-103",
        orgId: "org-taraj",
        recipientRole: "prospect",
        recipientEmail: "a@b.com",
        expiresAt: new Date("2026-12-15T10:00:00Z"),
        now,
      },
      TEST_SECRET,
    );

    const [encoded, sig] = token.split(".");
    const tamperedPayload = Buffer.from(
      JSON.stringify({
        bookingId: "bk-999-hijacked",
        orgId: "org-taraj",
        action: "manage",
        recipientRole: "prospect",
        recipientEmail: "a@b.com",
        iat: 1,
        exp: 9999999999,
      }),
      "utf8",
    ).toString("base64url");

    expect(
      verifyBookingManageToken(`${tamperedPayload}.${sig}`, { now, secret: TEST_SECRET }),
    ).toEqual({ valid: false, reason: "INVALID_SIGNATURE" });

    expect(
      verifyBookingManageToken(`${encoded}.badsignature`, { now, secret: TEST_SECRET }),
    ).toEqual({ valid: false, reason: "INVALID_SIGNATURE" });

    expect(
      verifyBookingManageToken("not-even-a-token", { now, secret: TEST_SECRET }),
    ).toEqual({ valid: false, reason: "MALFORMED" });
  });

  it("enforces action-scoped tokens while allowing general 'manage' tokens", () => {
    const now = new Date("2026-12-08T10:00:00Z");
    const expiresAt = new Date("2026-12-12T10:00:00Z");

    const cancelOnly = createBookingManageToken(
      {
        bookingId: "bk-104",
        orgId: "org-taraj",
        action: "cancel",
        recipientRole: "prospect",
        recipientEmail: "a@b.com",
        expiresAt,
        now,
      },
      TEST_SECRET,
    );

    expect(
      verifyBookingManageToken(cancelOnly, {
        now,
        requiredAction: "reschedule",
        secret: TEST_SECRET,
      }),
    ).toEqual({ valid: false, reason: "WRONG_ACTION" });

    expect(
      verifyBookingManageToken(cancelOnly, {
        now,
        requiredAction: "cancel",
        secret: TEST_SECRET,
      }).valid,
    ).toBe(true);
  });
});
