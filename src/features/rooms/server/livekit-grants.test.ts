import { describe, expect, it } from "vitest";
import { mintLiveKitRoomToken } from "./livekit-service";

const TEST_LK = {
  url: "wss://demandflow-test.livekit.cloud",
  apiKey: "APIKeyTestDemandFlow123",
  apiSecret: "APISecretTestDemandFlowMustBeAtLeast32CharsLong!",
};

function decodeJwtPayload(jwt: string): Record<string, unknown> {
  const payloadB64 = jwt.split(".")[1] ?? "";
  return JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8")) as Record<
    string,
    unknown
  >;
}

describe("LiveKit server-side token grants (Host vs Guest vs Waiting)", () => {
  it("mints a short-lived (<=15m) JWT with roomAdmin & roomRecord for Host", async () => {
    const res = await mintLiveKitRoomToken({
      bookingId: "bk-900",
      identity: "host-user-1",
      name: "Arjun Mehta",
      participantRole: "HOST",
      lobbyStatus: null,
      configOverride: TEST_LK,
    });

    expect(res.roomName).toBe("dfc-bk-900");
    expect(res.expiresInSec).toBeLessThanOrEqual(900);

    const claims = decodeJwtPayload(res.token);
    const video = claims.video as Record<string, unknown>;
    expect(claims.sub).toBe("host-user-1");
    const startSec = Number(claims.nbf ?? claims.iat);
    expect(Number(claims.exp) - startSec).toBeLessThanOrEqual(900);
    expect(video.room).toBe("dfc-bk-900");
    expect(video.roomJoin).toBe(true);
    expect(video.roomAdmin).toBe(true);
    expect(video.roomRecord).toBe(true);
    expect(video.canPublish).toBe(true);
  });

  it("mints standard media grants WITHOUT roomAdmin or roomRecord for an ADMITTED Guest", async () => {
    const res = await mintLiveKitRoomToken({
      bookingId: "bk-900",
      identity: "guest-sess-42",
      name: "Maya Patel",
      participantRole: "GUEST",
      lobbyStatus: "ADMITTED",
      configOverride: TEST_LK,
    });

    const claims = decodeJwtPayload(res.token);
    const video = claims.video as Record<string, unknown>;
    expect(video.roomJoin).toBe(true);
    expect(video.canPublish).toBe(true);
    expect(video.canSubscribe).toBe(true);
    expect(video.canPublishData).toBe(true);
    expect(video.roomAdmin).toBe(false);
    expect(video.roomRecord).toBe(false);
  });

  it("refuses to mint a LiveKit token for WAITING or DENIED guests", async () => {
    await expect(
      mintLiveKitRoomToken({
        bookingId: "bk-900",
        identity: "guest-waiting",
        name: "Waiting Guest",
        participantRole: "GUEST",
        lobbyStatus: "WAITING",
        configOverride: TEST_LK,
      }),
    ).rejects.toThrow(/Waiting for host admission/i);

    await expect(
      mintLiveKitRoomToken({
        bookingId: "bk-900",
        identity: "guest-denied",
        name: "Denied Guest",
        participantRole: "GUEST",
        lobbyStatus: "DENIED",
        configOverride: TEST_LK,
      }),
    ).rejects.toThrow(/Host declined entry/i);
  });
});
