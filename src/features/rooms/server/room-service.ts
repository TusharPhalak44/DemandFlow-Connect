import fs from "node:fs/promises";
import path from "node:path";
import {
  BookingStatus,
  RecordingStatus,
  RecordingStorageProvider,
  RoomLobbyStatus,
  RoomSenderRole,
  type Prisma,
} from "@prisma/client";
import { getPrisma } from "@/lib/db";
import type { SessionLike } from "@/features/auth/server/permissions";
import { skipPendingRemindersForBooking } from "@/features/reminders/server/reminder-service";
import {
  buildGuestRoomJoinUrl,
  createGuestRoomToken,
  verifyGuestRoomToken,
} from "../lib/room-token";
import {
  evaluateRoomOpenWindow,
  resolveBookingStatusOnRoomEvent,
  sanitizeAttachmentUrl,
  type RoomParticipantRole,
} from "../lib/room-window";
import {
  closeLiveKitRoom,
  getLiveKitRoomName,
  isLiveKitConfigured,
  mintLiveKitRoomToken,
  muteParticipantOnLiveKit,
  removeParticipantFromLiveKit,
  startLiveKitCompositeRecording,
  stopLiveKitCompositeRecording,
} from "./livekit-service";
import { enqueueRecordingJob } from "@/features/ai-mom/server/job-queue";

export class RoomAccessError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = "RoomAccessError";
  }
}

const ROOM_BOOKING_INCLUDE = {
  campaign: {
    select: {
      id: true,
      code: true,
      name: true,
      colorId: true,
      client: { select: { id: true, managerId: true, name: true } },
    },
  },
  meetingType: {
    select: { id: true, name: true, slug: true, colorId: true, durationMin: true },
  },
  host: {
    select: { id: true, name: true, email: true, title: true, timezone: true, avatarColor: true },
  },
  contact: {
    select: { id: true, name: true, email: true, company: true, title: true },
  },
  recordings: {
    orderBy: { startedAt: "desc" as const },
  },
} as const;

type RoomBooking = Prisma.BookingGetPayload<{ include: typeof ROOM_BOOKING_INCLUDE }>;

export interface ResolvedRoomCaller {
  booking: RoomBooking;
  role: RoomParticipantRole;
  userId: string | null;
  displayName: string;
  email: string;
}

export async function resolveRoomCaller(params: {
  bookingId: string;
  session: SessionLike | null;
  guestToken?: string | null;
}): Promise<ResolvedRoomCaller> {
  const prisma = getPrisma();
  const booking = await prisma.booking.findUnique({
    where: { id: params.bookingId },
    include: ROOM_BOOKING_INCLUDE,
  });
  if (!booking) {
    throw new RoomAccessError(404, "Meeting room not found.");
  }

  // 1. Authenticated org member (unless explicitly presenting a guestToken in URL)
  const user = params.session?.user;
  if (!params.guestToken && user?.id && user.orgId && user.orgId === booking.orgId) {
    if (user.role === "CLIENT_VIEWER") {
      throw new RoomAccessError(
        403,
        "Forbidden: client viewers cannot access live meeting rooms.",
      );
    }

    if (
      user.role === "CAMPAIGN_MANAGER" &&
      user.id !== booking.hostUserId &&
      booking.campaign?.client?.managerId !== user.id
    ) {
      throw new RoomAccessError(
        403,
        "Forbidden: you do not have access to this client's meeting room.",
      );
    }

    if (user.role === "REP" && user.id !== booking.hostUserId) {
      throw new RoomAccessError(
        403,
        "Forbidden: reps can only join their own hosted meeting rooms.",
      );
    }

    if (user.role === "AGENT" && booking.bookedByUserId !== user.id) {
      if (!booking.campaignId) {
        throw new RoomAccessError(
          403,
          "Forbidden: agents can only join rooms for bookings they scheduled.",
        );
      }
      const member = await prisma.campaignMember.findFirst({
        where: {
          orgId: booking.orgId,
          campaignId: booking.campaignId,
          userId: user.id,
        },
        select: { id: true },
      });
      if (!member) {
        throw new RoomAccessError(
          403,
          "Forbidden: agents can only join rooms for their assigned campaigns.",
        );
      }
    }

    const isHost =
      user.id === booking.hostUserId ||
      user.role === "ADMIN" ||
      user.role === "CAMPAIGN_MANAGER";
    return {
      booking,
      role: isHost ? "HOST" : "GUEST",
      userId: user.id,
      displayName: user.name ?? user.email ?? "Host",
      email: user.email ?? "",
    };
  }

  // 2. Signed guest join token from email (no account required)
  if (params.guestToken) {
    const verified = verifyGuestRoomToken(params.guestToken, {
      expectedBookingId: booking.id,
    });
    if (!verified.valid) {
      throw new RoomAccessError(
        401,
        verified.reason === "EXPIRED"
          ? "This guest meeting link has expired."
          : "Invalid guest meeting link.",
      );
    }
    if (verified.payload.orgId !== booking.orgId) {
      throw new RoomAccessError(403, "Invalid room link for this workspace.");
    }
    return {
      booking,
      role: "GUEST",
      userId: null,
      displayName: verified.payload.guestName || booking.contact.name,
      email: verified.payload.guestEmail || booking.contact.email,
    };
  }

  throw new RoomAccessError(
    401,
    "Please sign in as the host or use the signed join link from your confirmation email.",
  );
}

export async function getRoomBootstrapData(params: {
  bookingId: string;
  session: SessionLike | null;
  guestToken?: string | null;
}) {
  const caller = await resolveRoomCaller(params);
  const { booking } = caller;
  const prisma = getPrisma();
  const now = new Date();

  const windowEval = evaluateRoomOpenWindow({
    startAtUtc: booking.startAt,
    endAtUtc: booking.endAt,
    nowUtc: now,
    status: booking.status,
    isHost: caller.role === "HOST",
  });

  const [messages, activeRecording] = await Promise.all([
    prisma.roomMessage.findMany({
      where: { orgId: booking.orgId, bookingId: booking.id },
      orderBy: { createdAt: "asc" },
      take: 200,
    }),
    prisma.meetingRecording.findFirst({
      where: {
        orgId: booking.orgId,
        bookingId: booking.id,
        status: { in: [RecordingStatus.STARTING, RecordingStatus.RECORDING] },
      },
      orderBy: { startedAt: "desc" },
    }),
  ]);

  const guestToken = createGuestRoomToken({
    bookingId: booking.id,
    orgId: booking.orgId,
    guestName: booking.contact.name,
    guestEmail: booking.contact.email,
    bookingEndAt: booking.endAt,
  });

  const title = booking.campaign
    ? `${booking.campaign.code} · ${booking.campaign.name}`
    : booking.meetingType
      ? booking.meetingType.name
      : "DemandFlow Connect Session";

  return {
    booking: {
      id: booking.id,
      title,
      subtitle: booking.campaign?.client?.name ?? "TaRaj Global",
      colorId: booking.campaign?.colorId ?? booking.meetingType?.colorId ?? 1,
      status: booking.status,
      startAt: booking.startAt.toISOString(),
      endAt: booking.endAt.toISOString(),
      roomStartedAt: booking.roomStartedAt?.toISOString() ?? null,
      roomEndedAt: booking.roomEndedAt?.toISOString() ?? null,
      hostName: booking.host.name ?? booking.host.email,
      hostTitle: booking.host.title,
      hostAvatarColor: booking.host.avatarColor,
      prospectName: booking.contact.name,
      prospectCompany: booking.contact.company,
      prospectTimezone: booking.prospectTimezone,
      aiConsentGranted: booking.aiConsentGranted,
    },
    caller: {
      role: caller.role,
      displayName: caller.displayName,
      email: caller.email,
    },
    guestJoinUrl:
      caller.role === "HOST" ? buildGuestRoomJoinUrl(booking.id, guestToken) : null,
    livekitConfigured: isLiveKitConfigured(),
    window: windowEval,
    activeRecording: activeRecording
      ? {
          id: activeRecording.id,
          status: activeRecording.status,
          startedAt: activeRecording.startedAt.toISOString(),
          storageProvider: activeRecording.storageProvider,
        }
      : null,
    recordings: booking.recordings.map((r) => ({
      id: r.id,
      status: r.status,
      storageProvider: r.storageProvider,
      durationSec: r.durationSec,
      startedAt: r.startedAt.toISOString(),
      endedAt: r.endedAt?.toISOString() ?? null,
      transcriptStatus: r.transcriptStatus,
      downloadUrl: `/api/recordings/${r.id}/download`,
    })),
    messages: messages.map((m) => ({
      id: m.id,
      senderRole: m.senderRole,
      senderName: m.senderName,
      body: m.body,
      attachmentUrl: m.attachmentUrl,
      attachmentName: m.attachmentName,
      createdAt: m.createdAt.toISOString(),
    })),
  };
}

export async function requestLobbyEntry(params: {
  bookingId: string;
  session: SessionLike | null;
  guestToken?: string | null;
  guestSessionId: string;
  displayName?: string;
}) {
  const caller = await resolveRoomCaller(params);
  const { booking } = caller;

  const windowEval = evaluateRoomOpenWindow({
    startAtUtc: booking.startAt,
    endAtUtc: booking.endAt,
    nowUtc: new Date(),
    status: booking.status,
    isHost: caller.role === "HOST",
  });
  if (!windowEval.allowed) {
    throw new RoomAccessError(403, windowEval.message);
  }

  const prisma = getPrisma();
  const existing = await prisma.roomLobbyEntry.findUnique({
    where: {
      bookingId_guestSessionId: {
        bookingId: booking.id,
        guestSessionId: params.guestSessionId,
      },
    },
  });

  if (existing && existing.status === RoomLobbyStatus.ADMITTED) {
    return existing;
  }

  const guestName = params.displayName?.trim() || caller.displayName;
  const entry = await prisma.roomLobbyEntry.upsert({
    where: {
      bookingId_guestSessionId: {
        bookingId: booking.id,
        guestSessionId: params.guestSessionId,
      },
    },
    update: {
      guestName,
      status:
        existing?.status === RoomLobbyStatus.DENIED
          ? RoomLobbyStatus.DENIED
          : RoomLobbyStatus.WAITING,
      requestedAt: new Date(),
    },
    create: {
      orgId: booking.orgId,
      bookingId: booking.id,
      guestSessionId: params.guestSessionId,
      guestName,
      guestEmail: caller.email,
      status: RoomLobbyStatus.WAITING,
    },
  });

  await prisma.auditLog.create({
    data: {
      orgId: booking.orgId,
      actorId: caller.userId,
      action: "room.lobby_requested",
      entity: "Booking",
      entityId: booking.id,
      details: { guestName, guestEmail: caller.email, lobbyEntryId: entry.id },
    },
  });

  return entry;
}

export async function getLobbyStatusForGuest(params: {
  bookingId: string;
  session: SessionLike | null;
  guestToken?: string | null;
  guestSessionId: string;
}) {
  const caller = await resolveRoomCaller(params);
  const prisma = getPrisma();
  const entry = await prisma.roomLobbyEntry.findUnique({
    where: {
      bookingId_guestSessionId: {
        bookingId: caller.booking.id,
        guestSessionId: params.guestSessionId,
      },
    },
  });

  return {
    status: entry?.status ?? RoomLobbyStatus.WAITING,
    bookingStatus: caller.booking.status,
  };
}

export async function listLobbyEntriesForHost(params: {
  bookingId: string;
  session: SessionLike | null;
}) {
  const caller = await resolveRoomCaller({
    bookingId: params.bookingId,
    session: params.session,
  });
  if (caller.role !== "HOST") {
    throw new RoomAccessError(403, "Only the host can manage the waiting room.");
  }

  const prisma = getPrisma();
  const entries = await prisma.roomLobbyEntry.findMany({
    where: { orgId: caller.booking.orgId, bookingId: caller.booking.id },
    orderBy: { requestedAt: "desc" },
  });

  return entries.map((e) => ({
    id: e.id,
    guestSessionId: e.guestSessionId,
    guestName: e.guestName,
    guestEmail: e.guestEmail,
    status: e.status,
    requestedAt: e.requestedAt.toISOString(),
  }));
}

export async function decideLobbyEntry(params: {
  bookingId: string;
  entryId: string;
  decision: "ADMIT" | "DENY";
  session: SessionLike | null;
}) {
  const caller = await resolveRoomCaller({
    bookingId: params.bookingId,
    session: params.session,
  });
  if (caller.role !== "HOST") {
    throw new RoomAccessError(403, "Only the host can admit or deny guests.");
  }

  const prisma = getPrisma();
  const existing = await prisma.roomLobbyEntry.findFirst({
    where: {
      id: params.entryId,
      orgId: caller.booking.orgId,
      bookingId: caller.booking.id,
    },
  });
  if (!existing) {
    throw new RoomAccessError(404, "Lobby request not found.");
  }

  const nextStatus =
    params.decision === "ADMIT" ? RoomLobbyStatus.ADMITTED : RoomLobbyStatus.DENIED;

  const updated = await prisma.roomLobbyEntry.update({
    where: { id: existing.id },
    data: {
      status: nextStatus,
      decidedAt: new Date(),
      decidedByUserId: caller.userId,
    },
  });

  await prisma.auditLog.create({
    data: {
      orgId: caller.booking.orgId,
      actorId: caller.userId,
      action:
        params.decision === "ADMIT" ? "room.guest_admitted" : "room.guest_denied",
      entity: "Booking",
      entityId: caller.booking.id,
      details: { guestName: existing.guestName, guestEmail: existing.guestEmail },
    },
  });

  return updated;
}

export async function issueRoomTokenForCaller(params: {
  bookingId: string;
  session: SessionLike | null;
  guestToken?: string | null;
  guestSessionId?: string;
  displayName?: string;
  hostOverrideEarly?: boolean;
}) {
  const caller = await resolveRoomCaller(params);
  const { booking } = caller;
  const prisma = getPrisma();

  const windowEval = evaluateRoomOpenWindow({
    startAtUtc: booking.startAt,
    endAtUtc: booking.endAt,
    nowUtc: new Date(),
    status: booking.status,
    isHost: caller.role === "HOST",
    hostOverrideEarly: caller.role === "HOST" && Boolean(params.hostOverrideEarly),
  });
  if (!windowEval.allowed) {
    throw new RoomAccessError(403, windowEval.message);
  }

  let lobbyStatus: RoomLobbyStatus | null = null;
  if (caller.role === "GUEST") {
    if (!params.guestSessionId) {
      throw new RoomAccessError(400, "Missing guestSessionId.");
    }
    const entry = await prisma.roomLobbyEntry.findUnique({
      where: {
        bookingId_guestSessionId: {
          bookingId: booking.id,
          guestSessionId: params.guestSessionId,
        },
      },
    });
    lobbyStatus = entry?.status ?? RoomLobbyStatus.WAITING;
    if (lobbyStatus !== RoomLobbyStatus.ADMITTED) {
      return {
        admitted: false as const,
        lobbyStatus,
      };
    }
  }

  // Host joining automatically transitions CONFIRMED/RESCHEDULED -> IN_PROGRESS
  if (caller.role === "HOST") {
    const nextStatus = resolveBookingStatusOnRoomEvent(booking.status, "host_joined");
    if (nextStatus !== booking.status || !booking.roomStartedAt) {
      await prisma.booking.update({
        where: { id: booking.id },
        data: {
          status: nextStatus as BookingStatus,
          roomStartedAt: booking.roomStartedAt ?? new Date(),
        },
      });
    }
  }

  const displayName = params.displayName?.trim() || caller.displayName;
  const identity =
    caller.role === "HOST"
      ? `host-${caller.userId ?? booking.hostUserId}`
      : `guest-${params.guestSessionId ?? "anon"}`;

  await prisma.auditLog.create({
    data: {
      orgId: booking.orgId,
      actorId: caller.userId,
      action: caller.role === "HOST" ? "room.host_joined" : "room.guest_joined",
      entity: "Booking",
      entityId: booking.id,
      details: { identity, displayName, role: caller.role },
    },
  });

  if (!isLiveKitConfigured()) {
    return {
      admitted: true as const,
      mode: "local_preview" as const,
      token: null,
      wsUrl: null,
      roomName: getLiveKitRoomName(booking.id),
      identity,
      role: caller.role,
      expiresInSec: 900,
    };
  }

  const minted = await mintLiveKitRoomToken({
    bookingId: booking.id,
    identity,
    name: displayName,
    participantRole: caller.role,
    lobbyStatus,
    metadata: {
      email: caller.email,
      bookingId: booking.id,
    },
  });

  return {
    admitted: true as const,
    mode: "livekit" as const,
    token: minted.token,
    wsUrl: minted.wsUrl,
    roomName: minted.roomName,
    identity,
    role: caller.role,
    expiresInSec: minted.expiresInSec,
  };
}

export async function listRoomMessages(params: {
  bookingId: string;
  session: SessionLike | null;
  guestToken?: string | null;
}) {
  const caller = await resolveRoomCaller(params);
  const prisma = getPrisma();
  const rows = await prisma.roomMessage.findMany({
    where: { orgId: caller.booking.orgId, bookingId: caller.booking.id },
    orderBy: { createdAt: "asc" },
    take: 250,
  });

  return rows.map((m) => ({
    id: m.id,
    senderRole: m.senderRole,
    senderName: m.senderName,
    body: m.body,
    attachmentUrl: m.attachmentUrl,
    attachmentName: m.attachmentName,
    createdAt: m.createdAt.toISOString(),
  }));
}

export async function createRoomMessage(params: {
  bookingId: string;
  session: SessionLike | null;
  guestToken?: string | null;
  senderName?: string;
  body: string;
  attachmentUrl?: string;
  attachmentName?: string;
}) {
  const caller = await resolveRoomCaller(params);
  const cleanBody = params.body.trim();
  const safeUrl = sanitizeAttachmentUrl(params.attachmentUrl);
  if (!cleanBody && !safeUrl) {
    throw new RoomAccessError(400, "Message body or file link is required.");
  }

  const prisma = getPrisma();
  const created = await prisma.roomMessage.create({
    data: {
      orgId: caller.booking.orgId,
      bookingId: caller.booking.id,
      senderRole: caller.role === "HOST" ? RoomSenderRole.HOST : RoomSenderRole.GUEST,
      senderUserId: caller.userId,
      senderName: params.senderName?.trim() || caller.displayName,
      body: cleanBody || (params.attachmentName?.trim() || "Shared a file link"),
      attachmentUrl: safeUrl,
      attachmentName: safeUrl
        ? params.attachmentName?.trim() || safeUrl.split("/").pop() || "Shared link"
        : null,
    },
  });

  return {
    id: created.id,
    senderRole: created.senderRole,
    senderName: created.senderName,
    body: created.body,
    attachmentUrl: created.attachmentUrl,
    attachmentName: created.attachmentName,
    createdAt: created.createdAt.toISOString(),
  };
}

export async function moderateRoomParticipant(params: {
  bookingId: string;
  session: SessionLike | null;
  participantIdentity: string;
  action: "mute" | "remove";
  trackSid?: string;
}) {
  const caller = await resolveRoomCaller({
    bookingId: params.bookingId,
    session: params.session,
  });
  if (caller.role !== "HOST") {
    throw new RoomAccessError(403, "Only the host can mute or remove participants.");
  }

  try {
    if (params.action === "mute") {
      await muteParticipantOnLiveKit({
        bookingId: caller.booking.id,
        participantIdentity: params.participantIdentity,
        trackSid: params.trackSid,
        muted: true,
      });
    } else {
      await removeParticipantFromLiveKit({
        bookingId: caller.booking.id,
        participantIdentity: params.participantIdentity,
      });
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : "LiveKit moderation failed.";
    const status = /not found|does not exist|404/i.test(msg) ? 404 : 502;
    throw new RoomAccessError(status, msg);
  }

  const prisma = getPrisma();
  await prisma.auditLog.create({
    data: {
      orgId: caller.booking.orgId,
      actorId: caller.userId,
      action:
        params.action === "mute"
          ? "room.participant_muted"
          : "room.participant_removed",
      entity: "Booking",
      entityId: caller.booking.id,
      details: { participantIdentity: params.participantIdentity },
    },
  });

  return { ok: true };
}

export async function startBookingRecording(params: {
  bookingId: string;
  session: SessionLike | null;
}) {
  const caller = await resolveRoomCaller({
    bookingId: params.bookingId,
    session: params.session,
  });
  if (caller.role !== "HOST") {
    throw new RoomAccessError(403, "Only the host can start recording.");
  }

  const prisma = getPrisma();
  const active = await prisma.meetingRecording.findFirst({
    where: {
      orgId: caller.booking.orgId,
      bookingId: caller.booking.id,
      status: { in: [RecordingStatus.STARTING, RecordingStatus.RECORDING] },
    },
  });
  if (active) {
    return { recording: active, warning: null };
  }

  const created = await prisma.meetingRecording.create({
    data: {
      orgId: caller.booking.orgId,
      bookingId: caller.booking.id,
      status: RecordingStatus.STARTING,
      storageProvider: RecordingStorageProvider.LOCAL,
      startedByUserId: caller.userId,
    },
  });

  let warning: string | null = null;
  try {
    const started = await startLiveKitCompositeRecording({
      bookingId: caller.booking.id,
      orgId: caller.booking.orgId,
      recordingId: created.id,
    });
    warning = started.warning ?? null;

    const updated = await prisma.meetingRecording.update({
      where: { id: created.id },
      data: {
        egressId: started.egressId,
        storageProvider:
          started.mode === "egress_s3"
            ? RecordingStorageProvider.S3
            : RecordingStorageProvider.LOCAL,
        storageKey: started.storageKey,
        mimeType: started.mode === "egress_s3" ? "video/mp4" : "video/webm",
        status: RecordingStatus.RECORDING,
      },
    });

    await prisma.auditLog.create({
      data: {
        orgId: caller.booking.orgId,
        actorId: caller.userId,
        action: "room.recording_started",
        entity: "MeetingRecording",
        entityId: updated.id,
        details: {
          bookingId: caller.booking.id,
          storageProvider: updated.storageProvider,
          egressId: updated.egressId,
        },
      },
    });

    return { recording: updated, warning };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to start egress";
    await prisma.meetingRecording.update({
      where: { id: created.id },
      data: { status: RecordingStatus.FAILED, lastError: message },
    });
    throw new RoomAccessError(500, message);
  }
}

export async function stopBookingRecording(params: {
  bookingId: string;
  session: SessionLike | null;
  recordingId?: string;
  durationSec?: number;
  localBlob?: Buffer;
}) {
  const caller = await resolveRoomCaller({
    bookingId: params.bookingId,
    session: params.session,
  });
  if (caller.role !== "HOST") {
    throw new RoomAccessError(403, "Only the host can stop recording.");
  }

  const prisma = getPrisma();
  const rec = await prisma.meetingRecording.findFirst({
    where: {
      orgId: caller.booking.orgId,
      bookingId: caller.booking.id,
      ...(params.recordingId ? { id: params.recordingId } : {}),
      status: { in: [RecordingStatus.STARTING, RecordingStatus.RECORDING] },
    },
    orderBy: { startedAt: "desc" },
  });
  if (!rec) {
    return { stopped: false };
  }

  const now = new Date();
  const computedDuration =
    params.durationSec ??
    Math.max(1, Math.round((now.getTime() - rec.startedAt.getTime()) / 1000));

  if (rec.egressId) {
    try {
      await stopLiveKitCompositeRecording(rec.egressId);
    } catch {
      // Egress may have already finalized
    }
    const updated = await prisma.meetingRecording.update({
      where: { id: rec.id },
      data: {
        status: RecordingStatus.PROCESSING,
        endedAt: now,
        durationSec: computedDuration,
      },
    });
    if (caller.booking.aiConsentGranted) {
    await enqueueRecordingJob({
      orgId: caller.booking.orgId,
      bookingId: caller.booking.id,
      recordingId: updated.id,
    }).catch(() => null);
  }

  return { stopped: true, recording: updated };
  }

  // Local dev storage path: persist file under ./storage/recordings ONLY when FS is writable (never crash with EROFS on serverless)
  const isServerless = Boolean(process.env.VERCEL);
  const storageKey =
    rec.storageKey ??
    `recordings/${caller.booking.orgId}/${caller.booking.id}/${rec.id}.webm`;
  let persistedStorageKey: string | null = null;
  let persistedSizeBytes = 0;
  let persistedMimeType = "application/json";
  let storagePending = false;

  const payload =
    params.localBlob && params.localBlob.length > 0
      ? params.localBlob
      : Buffer.from(
          JSON.stringify(
            {
              product: "DemandFlow Connect",
              bookingId: caller.booking.id,
              recordingId: rec.id,
              startedAt: rec.startedAt.toISOString(),
              endedAt: now.toISOString(),
              durationSec: computedDuration,
              note: "Recording metadata artifact (configure S3 recording storage for LiveKit Cloud Egress MP4 upload).",
            },
            null,
            2,
          ),
          "utf8",
        );

  if (!isServerless) {
    try {
      const absPath = path.resolve(process.cwd(), "storage", storageKey);
      await fs.mkdir(path.dirname(absPath), { recursive: true });
      await fs.writeFile(absPath, payload);
      persistedStorageKey = storageKey;
      persistedSizeBytes = payload.length;
      persistedMimeType =
        params.localBlob && params.localBlob.length > 0
          ? "video/webm"
          : "application/json";
    } catch (fsErr) {
      const code = (fsErr as NodeJS.ErrnoException)?.code;
      if (code === "EROFS" || code === "EACCES" || code === "EPERM") {
        storagePending = true;
      } else {
        throw fsErr;
      }
    }
  } else {
    storagePending = true;
  }

  const updated = await prisma.meetingRecording.update({
    where: { id: rec.id },
    data: {
      storageKey: persistedStorageKey,
      status: RecordingStatus.READY,
      endedAt: now,
      durationSec: computedDuration,
      sizeBytes: persistedSizeBytes,
      mimeType: persistedMimeType,
      playbackUrl: persistedStorageKey ? `/api/recordings/${rec.id}/download` : null,
      lastError: storagePending
        ? "Cloud recording storage (S3) is pending setup; session metadata saved."
        : null,
      transcriptStatus: "READY_FOR_TRANSCRIPTION",
    },
  });

  await prisma.auditLog.create({
    data: {
      orgId: caller.booking.orgId,
      actorId: caller.userId,
      action: "room.recording_stopped",
      entity: "MeetingRecording",
      entityId: updated.id,
      details: {
        bookingId: caller.booking.id,
        durationSec: computedDuration,
        transcriptStatus: updated.transcriptStatus,
        storagePending,
      },
    },
  });

  if (caller.booking.aiConsentGranted) {
    await enqueueRecordingJob({
      orgId: caller.booking.orgId,
      bookingId: caller.booking.id,
      recordingId: updated.id,
    }).catch(() => null);
  }

  return {
    stopped: true,
    recording: updated,
    storagePending,
    notice: storagePending
      ? "Recording session saved, but cloud video storage (S3) is pending setup. Configure S3 keys in Settings → Integrations for MP4 playback."
      : null,
  };
}

export async function recordRoomSessionEvent(params: {
  bookingId: string;
  event: "participant_left" | "meeting_ended";
  session: SessionLike | null;
  guestToken?: string | null;
}) {
  const caller = await resolveRoomCaller(params);
  const { booking } = caller;
  const prisma = getPrisma();

  if (params.event === "participant_left") {
    await prisma.auditLog.create({
      data: {
        orgId: booking.orgId,
        actorId: caller.userId,
        action: "room.participant_left",
        entity: "Booking",
        entityId: booking.id,
        details: { displayName: caller.displayName, role: caller.role },
      },
    });
    return { status: booking.status };
  }

  if (caller.role !== "HOST") {
    throw new RoomAccessError(403, "Only the host can end the meeting for everyone.");
  }

  // Stop any running recording gracefully before completing
  await stopBookingRecording({ bookingId: booking.id, session: params.session }).catch(
    () => {},
  );

  const nextStatus = resolveBookingStatusOnRoomEvent(booking.status, "meeting_ended");
  const updated = await prisma.booking.update({
    where: { id: booking.id },
    data: {
      status: nextStatus as BookingStatus,
      roomEndedAt: new Date(),
    },
  });

  await skipPendingRemindersForBooking(booking.orgId, booking.id);
  await closeLiveKitRoom(booking.id);

  await prisma.auditLog.create({
    data: {
      orgId: booking.orgId,
      actorId: caller.userId,
      action: "room.ended",
      entity: "Booking",
      entityId: booking.id,
      details: { previousStatus: booking.status, newStatus: updated.status },
    },
  });

  return { status: updated.status };
}
