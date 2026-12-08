export const ROOM_EARLY_OPEN_MINUTES = 10;

export type RoomWindowEvaluation =
  | { allowed: true; state: "open" }
  | {
      allowed: false;
      state: "too_early";
      opensAtIso: string;
      opensInSec: number;
      hostCanOpenEarly: boolean;
      message: string;
    }
  | {
      allowed: false;
      state: "cancelled" | "ended";
      message: string;
    };

/**
 * Pure room open-window evaluator.
 * - Rooms open 10 minutes before the booking's scheduled startAt (in UTC).
 * - IN_PROGRESS rooms are always open.
 * - CANCELLED / NO_SHOW bookings cannot be joined.
 * - COMPLETED bookings show the post-call summary & recording view.
 */
export function evaluateRoomOpenWindow(params: {
  startAtUtc: Date;
  endAtUtc: Date;
  nowUtc: Date;
  status: string;
  isHost: boolean;
  hostOverrideEarly?: boolean;
}): RoomWindowEvaluation {
  if (params.status === "CANCELLED" || params.status === "NO_SHOW") {
    return {
      allowed: false,
      state: "cancelled",
      message: `This meeting is marked ${params.status.toLowerCase().replace("_", "-")} and the video room is closed.`,
    };
  }

  if (params.status === "COMPLETED") {
    return {
      allowed: false,
      state: "ended",
      message: "This meeting has ended. Recordings and chat history remain available on the booking record.",
    };
  }

  if (params.status === "IN_PROGRESS") {
    return { allowed: true, state: "open" };
  }

  const opensAtMs = params.startAtUtc.getTime() - ROOM_EARLY_OPEN_MINUTES * 60_000;
  const nowMs = params.nowUtc.getTime();

  if (nowMs < opensAtMs) {
    if (params.isHost && params.hostOverrideEarly) {
      return { allowed: true, state: "open" };
    }
    const opensInSec = Math.max(1, Math.ceil((opensAtMs - nowMs) / 1000));
    return {
      allowed: false,
      state: "too_early",
      opensAtIso: new Date(opensAtMs).toISOString(),
      opensInSec,
      hostCanOpenEarly: params.isHost,
      message: `This room opens ${ROOM_EARLY_OPEN_MINUTES} minutes before the scheduled start time.`,
    };
  }

  return { allowed: true, state: "open" };
}

export type RoomParticipantRole = "HOST" | "GUEST";
export type LobbyDecisionState = "WAITING" | "ADMITTED" | "DENIED" | "LEFT" | null;

export interface LiveKitGrantSet {
  roomJoin: true;
  canPublish: true;
  canSubscribe: true;
  canPublishData: true;
  roomAdmin: boolean;
  roomRecord: boolean;
}

export type TokenGrantDecision =
  | { allowed: true; grants: LiveKitGrantSet }
  | { allowed: false; reason: "WAITING" | "DENIED" };

/**
 * Pure grant & lobby admission policy:
 * - Hosts always receive roomAdmin + roomRecord grants.
 * - Guests receive standard media/data grants ONLY when ADMITTED by the host.
 * - Waiting or denied guests NEVER receive a LiveKit token.
 */
export function resolveLiveKitGrants(params: {
  participantRole: RoomParticipantRole;
  lobbyStatus: LobbyDecisionState;
}): TokenGrantDecision {
  if (params.participantRole === "HOST") {
    return {
      allowed: true,
      grants: {
        roomJoin: true,
        canPublish: true,
        canSubscribe: true,
        canPublishData: true,
        roomAdmin: true,
        roomRecord: true,
      },
    };
  }

  if (params.lobbyStatus === "ADMITTED") {
    return {
      allowed: true,
      grants: {
        roomJoin: true,
        canPublish: true,
        canSubscribe: true,
        canPublishData: true,
        roomAdmin: false,
        roomRecord: false,
      },
    };
  }

  return {
    allowed: false,
    reason: params.lobbyStatus === "DENIED" ? "DENIED" : "WAITING",
  };
}

/**
 * Pure booking status transition rule driven by room session events:
 * - Host joining transitions CONFIRMED/RESCHEDULED -> IN_PROGRESS.
 * - Ending meeting transitions IN_PROGRESS/CONFIRMED/RESCHEDULED -> COMPLETED.
 */
export function resolveBookingStatusOnRoomEvent(
  currentStatus: string,
  event: "host_joined" | "meeting_ended",
): string {
  if (event === "host_joined") {
    if (currentStatus === "CONFIRMED" || currentStatus === "RESCHEDULED") {
      return "IN_PROGRESS";
    }
    return currentStatus;
  }

  if (
    currentStatus === "IN_PROGRESS" ||
    currentStatus === "CONFIRMED" ||
    currentStatus === "RESCHEDULED"
  ) {
    return "COMPLETED";
  }
  return currentStatus;
}

export function sanitizeAttachmentUrl(raw?: string | null): string | null {
  if (!raw || !raw.trim()) return null;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}
