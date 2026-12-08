import { describe, expect, it } from "vitest";
import {
  resolveBookingStatusOnRoomEvent,
  resolveLiveKitGrants,
  sanitizeAttachmentUrl,
} from "../lib/room-window";

describe("Lobby admission logic, auto booking status lifecycle, and chat attachment safety", () => {
  it("enforces lobby state transitions for guests vs hosts", () => {
    expect(
      resolveLiveKitGrants({ participantRole: "GUEST", lobbyStatus: "WAITING" }),
    ).toEqual({ allowed: false, reason: "WAITING" });

    expect(
      resolveLiveKitGrants({ participantRole: "GUEST", lobbyStatus: "DENIED" }),
    ).toEqual({ allowed: false, reason: "DENIED" });

    const admitted = resolveLiveKitGrants({
      participantRole: "GUEST",
      lobbyStatus: "ADMITTED",
    });
    expect(admitted.allowed).toBe(true);
    if (admitted.allowed) {
      expect(admitted.grants.roomAdmin).toBe(false);
      expect(admitted.grants.roomRecord).toBe(false);
    }

    const host = resolveLiveKitGrants({
      participantRole: "HOST",
      lobbyStatus: null,
    });
    expect(host.allowed).toBe(true);
    if (host.allowed) {
      expect(host.grants.roomAdmin).toBe(true);
      expect(host.grants.roomRecord).toBe(true);
    }
  });

  it("auto-transitions booking status CONFIRMED -> IN_PROGRESS on host join and -> COMPLETED on end", () => {
    expect(resolveBookingStatusOnRoomEvent("CONFIRMED", "host_joined")).toBe("IN_PROGRESS");
    expect(resolveBookingStatusOnRoomEvent("RESCHEDULED", "host_joined")).toBe("IN_PROGRESS");
    expect(resolveBookingStatusOnRoomEvent("IN_PROGRESS", "host_joined")).toBe("IN_PROGRESS");

    expect(resolveBookingStatusOnRoomEvent("IN_PROGRESS", "meeting_ended")).toBe("COMPLETED");
    expect(resolveBookingStatusOnRoomEvent("CONFIRMED", "meeting_ended")).toBe("COMPLETED");
    expect(resolveBookingStatusOnRoomEvent("CANCELLED", "meeting_ended")).toBe("CANCELLED");
  });

  it("sanitizes chat file attachment URLs (allows https/http, blocks javascript:)", () => {
    expect(sanitizeAttachmentUrl("https://docs.tarajglobal.io/deck.pdf")).toBe(
      "https://docs.tarajglobal.io/deck.pdf",
    );
    expect(sanitizeAttachmentUrl("javascript:alert(1)")).toBeNull();
    expect(sanitizeAttachmentUrl("data:text/html,<script>x</script>")).toBeNull();
    expect(sanitizeAttachmentUrl("")).toBeNull();
  });
});
