import {
  AccessToken,
  EgressClient,
  EncodedFileOutput,
  EncodedFileType,
  RoomServiceClient,
  S3Upload,
  WebhookReceiver,
} from "livekit-server-sdk";
import {
  resolveLiveKitGrants,
  type LobbyDecisionState,
  type RoomParticipantRole,
} from "../lib/room-window";

export const DEFAULT_LIVEKIT_TOKEN_TTL_SECONDS = 15 * 60; // 15 minutes short-lived JWT

export function getLiveKitRoomName(bookingId: string): string {
  return `dfc-${bookingId}`;
}

export interface LiveKitEnvConfig {
  wsUrl: string;
  httpUrl: string;
  apiKey: string;
  apiSecret: string;
}

export function getLiveKitConfig(overrides?: {
  url?: string;
  apiKey?: string;
  apiSecret?: string;
}): LiveKitEnvConfig | null {
  const wsUrl = (overrides?.url ?? process.env.LIVEKIT_URL)?.trim();
  const apiKey = (overrides?.apiKey ?? process.env.LIVEKIT_API_KEY)?.trim();
  const apiSecret = (overrides?.apiSecret ?? process.env.LIVEKIT_API_SECRET)?.trim();

  if (!wsUrl || !apiKey || !apiSecret) return null;

  const httpUrl = wsUrl
    .replace(/^wss:\/\//i, "https://")
    .replace(/^ws:\/\//i, "http://");

  return { wsUrl, httpUrl, apiKey, apiSecret };
}

export function isLiveKitConfigured(): boolean {
  return getLiveKitConfig() !== null;
}

export function isS3RecordingStorageConfigured(): boolean {
  return Boolean(
    process.env.S3_BUCKET?.trim() &&
      process.env.S3_ACCESS_KEY?.trim() &&
      process.env.S3_SECRET_KEY?.trim(),
  );
}

/**
 * Mints a short-lived LiveKit room JWT with strict host vs guest grants.
 * Throws if an unadmitted or denied guest attempts to mint a token.
 */
export async function mintLiveKitRoomToken(params: {
  bookingId: string;
  identity: string;
  name: string;
  participantRole: RoomParticipantRole;
  lobbyStatus: LobbyDecisionState;
  metadata?: Record<string, unknown>;
  ttlSeconds?: number;
  configOverride?: { url?: string; apiKey?: string; apiSecret?: string };
}): Promise<{
  token: string;
  wsUrl: string;
  roomName: string;
  expiresInSec: number;
  grants: ReturnType<typeof resolveLiveKitGrants>;
}> {
  const decision = resolveLiveKitGrants({
    participantRole: params.participantRole,
    lobbyStatus: params.lobbyStatus,
  });

  if (!decision.allowed) {
    const err = new Error(
      decision.reason === "DENIED"
        ? "Host declined entry to this meeting room."
        : "Waiting for host admission before issuing media token.",
    );
    (err as Error & { code?: string }).code = decision.reason;
    throw err;
  }

  const cfg = getLiveKitConfig(params.configOverride);
  if (!cfg) {
    throw new Error(
      "LiveKit is not configured. Add LIVEKIT_URL, LIVEKIT_API_KEY, and LIVEKIT_API_SECRET to .env.local.",
    );
  }

  const roomName = getLiveKitRoomName(params.bookingId);
  const ttlSeconds = Math.min(
    Math.max(params.ttlSeconds ?? DEFAULT_LIVEKIT_TOKEN_TTL_SECONDS, 60),
    DEFAULT_LIVEKIT_TOKEN_TTL_SECONDS,
  );

  const at = new AccessToken(cfg.apiKey, cfg.apiSecret, {
    identity: params.identity,
    name: params.name,
    ttl: ttlSeconds,
    metadata: JSON.stringify({
      role: params.participantRole,
      ...(params.metadata ?? {}),
    }),
  });

  at.addGrant({
    room: roomName,
    roomJoin: decision.grants.roomJoin,
    canPublish: decision.grants.canPublish,
    canSubscribe: decision.grants.canSubscribe,
    canPublishData: decision.grants.canPublishData,
    roomAdmin: decision.grants.roomAdmin,
    roomRecord: decision.grants.roomRecord,
  });

  const token = await at.toJwt();
  return {
    token,
    wsUrl: cfg.wsUrl,
    roomName,
    expiresInSec: ttlSeconds,
    grants: decision,
  };
}

export async function muteParticipantOnLiveKit(params: {
  bookingId: string;
  participantIdentity: string;
  trackSid?: string;
  muted: boolean;
}) {
  const cfg = getLiveKitConfig();
  if (!cfg) return { skipped: true };

  const roomService = new RoomServiceClient(cfg.httpUrl, cfg.apiKey, cfg.apiSecret);
  const roomName = getLiveKitRoomName(params.bookingId);

  if (params.trackSid) {
    await roomService.mutePublishedTrack(
      roomName,
      params.participantIdentity,
      params.trackSid,
      params.muted,
    );
    return { skipped: false, mutedTracks: 1 };
  }

  // Mute all audio tracks for this participant
  const participant = await roomService.getParticipant(
    roomName,
    params.participantIdentity,
  );
  const audioTracks = participant.tracks.filter((t) => t.type === 0); // TrackType.AUDIO = 0
  await Promise.all(
    audioTracks.map((t) =>
      roomService.mutePublishedTrack(
        roomName,
        params.participantIdentity,
        t.sid,
        params.muted,
      ),
    ),
  );
  return { skipped: false, mutedTracks: audioTracks.length };
}

export async function removeParticipantFromLiveKit(params: {
  bookingId: string;
  participantIdentity: string;
}) {
  const cfg = getLiveKitConfig();
  if (!cfg) return { skipped: true };

  const roomService = new RoomServiceClient(cfg.httpUrl, cfg.apiKey, cfg.apiSecret);
  await roomService.removeParticipant(
    getLiveKitRoomName(params.bookingId),
    params.participantIdentity,
  );
  return { skipped: false };
}

export async function closeLiveKitRoom(bookingId: string) {
  const cfg = getLiveKitConfig();
  if (!cfg) return { skipped: true };

  try {
    const roomService = new RoomServiceClient(cfg.httpUrl, cfg.apiKey, cfg.apiSecret);
    await roomService.deleteRoom(getLiveKitRoomName(bookingId));
    return { skipped: false };
  } catch {
    // Room may not exist yet or already closed
    return { skipped: true };
  }
}

export async function startLiveKitCompositeRecording(params: {
  bookingId: string;
  orgId: string;
  recordingId: string;
}): Promise<{
  mode: "egress_s3" | "local_dev";
  egressId: string | null;
  storageKey: string;
  warning?: string;
}> {
  const storageKey = `recordings/${params.orgId}/${params.bookingId}/${params.recordingId}.mp4`;
  const cfg = getLiveKitConfig();

  if (!cfg || !isS3RecordingStorageConfigured()) {
    return {
      mode: "local_dev",
      egressId: null,
      storageKey: `recordings/${params.orgId}/${params.bookingId}/${params.recordingId}.webm`,
      warning: !cfg
        ? "LiveKit credentials not set — using local dev recording mode."
        : "S3 storage not configured — using local dev recording mode.",
    };
  }

  const egress = new EgressClient(cfg.httpUrl, cfg.apiKey, cfg.apiSecret);
  const s3Output = new S3Upload({
    accessKey: process.env.S3_ACCESS_KEY!.trim(),
    secret: process.env.S3_SECRET_KEY!.trim(),
    region: process.env.S3_REGION?.trim() || "us-east-1",
    bucket: process.env.S3_BUCKET!.trim(),
    ...(process.env.S3_ENDPOINT?.trim()
      ? { endpoint: process.env.S3_ENDPOINT.trim(), forcePathStyle: true }
      : {}),
  });

  const fileOutput = new EncodedFileOutput({
    fileType: EncodedFileType.MP4,
    filepath: storageKey,
    output: { case: "s3", value: s3Output },
  });

  const info = await egress.startRoomCompositeEgress(
    getLiveKitRoomName(params.bookingId),
    fileOutput,
    { layout: "speaker-dark" },
  );

  return {
    mode: "egress_s3",
    egressId: info.egressId,
    storageKey,
  };
}

export async function stopLiveKitCompositeRecording(egressId: string) {
  const cfg = getLiveKitConfig();
  if (!cfg) return;
  const egress = new EgressClient(cfg.httpUrl, cfg.apiKey, cfg.apiSecret);
  await egress.stopEgress(egressId);
}

export async function receiveLiveKitWebhookEvent(
  rawBody: string,
  authHeader?: string | null,
) {
  const cfg = getLiveKitConfig();
  if (!cfg) {
    throw new Error("LiveKit credentials are not configured.");
  }
  const receiver = new WebhookReceiver(cfg.apiKey, cfg.apiSecret);
  return receiver.receive(rawBody, authHeader ?? undefined);
}
