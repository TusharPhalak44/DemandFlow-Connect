import { describe, expect, it } from "vitest";
import {
  buildGuestRoomJoinUrl,
  createGuestRoomToken,
  verifyGuestRoomToken,
} from "./room-token";
import { evaluateRoomOpenWindow } from "./room-window";

const SECRET = "test-room-signing-secret-demandflow-connect-32ch";

describe("Signed guest room tokens & 10-min pre-open window", () => {
  it("mints and verifies a guest join token round-trip without requiring login", () => {
    const now = new Date("2026-12-10T09:00:00Z");
    const endAt = new Date("2026-12-10T10:30:00Z");

    const token = createGuestRoomToken(
      {
        bookingId: "bk-room-1",
        orgId: "org-taraj",
        guestName: "Maya Patel",
        guestEmail: "Maya@NorthstarCloud.io",
        bookingEndAt: endAt,
        now,
      },
      SECRET,
    );

    const url = buildGuestRoomJoinUrl("bk-room-1", token, "https://connect.tarajglobal.io");
    expect(url).toContain("/room/bk-room-1?guestToken=");

    const res = verifyGuestRoomToken(token, {
      expectedBookingId: "bk-room-1",
      now: new Date("2026-12-10T09:55:00Z"),
      secret: SECRET,
    });
    expect(res.valid).toBe(true);
    if (res.valid) {
      expect(res.payload.guestEmail).toBe("maya@northstarcloud.io");
      expect(res.payload.guestName).toBe("Maya Patel");
    }
  });

  it("rejects tampered, expired, or wrong-booking guest tokens", () => {
    const now = new Date("2026-12-10T09:00:00Z");
    const token = createGuestRoomToken(
      {
        bookingId: "bk-room-1",
        orgId: "org-taraj",
        guestName: "Maya",
        guestEmail: "maya@northstarcloud.io",
        bookingEndAt: new Date("2026-12-10T10:00:00Z"),
        expiresAt: new Date("2026-12-10T12:00:00Z"),
        now,
      },
      SECRET,
    );

    expect(
      verifyGuestRoomToken(token, {
        expectedBookingId: "bk-other",
        now,
        secret: SECRET,
      }),
    ).toEqual({ valid: false, reason: "BOOKING_MISMATCH" });

    expect(
      verifyGuestRoomToken(token, {
        expectedBookingId: "bk-room-1",
        now: new Date("2026-12-10T12:00:01Z"),
        secret: SECRET,
      }),
    ).toEqual({ valid: false, reason: "EXPIRED" });

    expect(
      verifyGuestRoomToken(`${token}x`, {
        expectedBookingId: "bk-room-1",
        now,
        secret: SECRET,
      }),
    ).toEqual({ valid: false, reason: "INVALID_SIGNATURE" });
  });

  it("opens rooms exactly 10 minutes before scheduled startAt and blocks cancelled/completed", () => {
    const startAt = new Date("2026-12-10T10:00:00Z");
    const endAt = new Date("2026-12-10T10:30:00Z");

    // 11 minutes early -> closed for guest
    const early = evaluateRoomOpenWindow({
      startAtUtc: startAt,
      endAtUtc: endAt,
      nowUtc: new Date("2026-12-10T09:49:00Z"),
      status: "CONFIRMED",
      isHost: false,
    });
    expect(early.allowed).toBe(false);
    if (!early.allowed && early.state === "too_early") {
      expect(early.opensInSec).toBe(60);
      expect(early.hostCanOpenEarly).toBe(false);
    }

    // Exactly 10 minutes before -> OPEN!
    const openAt10m = evaluateRoomOpenWindow({
      startAtUtc: startAt,
      endAtUtc: endAt,
      nowUtc: new Date("2026-12-10T09:50:00Z"),
      status: "CONFIRMED",
      isHost: false,
    });
    expect(openAt10m).toEqual({ allowed: true, state: "open" });

    // Host override early -> allowed
    const hostEarly = evaluateRoomOpenWindow({
      startAtUtc: startAt,
      endAtUtc: endAt,
      nowUtc: new Date("2026-12-10T09:30:00Z"),
      status: "CONFIRMED",
      isHost: true,
      hostOverrideEarly: true,
    });
    expect(hostEarly).toEqual({ allowed: true, state: "open" });

    // Cancelled -> blocked
    const cancelled = evaluateRoomOpenWindow({
      startAtUtc: startAt,
      endAtUtc: endAt,
      nowUtc: new Date("2026-12-10T10:00:00Z"),
      status: "CANCELLED",
      isHost: true,
    });
    expect(cancelled.allowed).toBe(false);
  });
});
