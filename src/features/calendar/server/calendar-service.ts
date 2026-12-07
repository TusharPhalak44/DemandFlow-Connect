import crypto from "node:crypto";
import { addDays } from "date-fns";
import { CalendarConnectionStatus, CalendarProvider } from "@prisma/client";
import { getPrisma } from "@/lib/db";
import { requireRole, type SessionLike } from "@/features/auth/server/permissions";
import { decryptToken, encryptToken } from "./token-crypto";
import {
  GoogleTokenRevokedError,
  deleteGoogleCalendarEvent,
  exchangeGoogleCode,
  fetchGooglePrimaryCalendarEmail,
  insertGoogleCalendarEvent,
  patchGoogleCalendarEvent,
  queryGoogleFreeBusy,
  refreshGoogleAccessToken,
  watchGoogleCalendarEvents,
} from "./google-client";

const BUSY_CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const SYNC_HORIZON_DAYS = 21;

function parseCalendarIds(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    const strings = raw.filter((v): v is string => typeof v === "string" && v.length > 0);
    if (strings.length > 0) return strings;
  }
  return ["primary"];
}

export async function connectGoogleCalendarFromCallback(params: {
  orgId: string;
  userId: string;
  code: string;
}) {
  const prisma = getPrisma();
  const tokens = await exchangeGoogleCode(params.code);
  const accountEmail = await fetchGooglePrimaryCalendarEmail(tokens.accessToken);

  const existing = await prisma.calendarConnection.findUnique({
    where: {
      orgId_userId_provider: {
        orgId: params.orgId,
        userId: params.userId,
        provider: CalendarProvider.GOOGLE,
      },
    },
  });

  if (!tokens.refreshToken && !existing?.encryptedRefreshToken) {
    throw new Error(
      "Google did not return a refresh token. Please revoke prior app access in Google Account settings and reconnect.",
    );
  }

  const encrypted = tokens.refreshToken ? encryptToken(tokens.refreshToken) : null;

  const connection = await prisma.calendarConnection.upsert({
    where: {
      orgId_userId_provider: {
        orgId: params.orgId,
        userId: params.userId,
        provider: CalendarProvider.GOOGLE,
      },
    },
    update: {
      accountEmail: accountEmail ?? existing?.accountEmail ?? null,
      ...(encrypted
        ? {
            encryptedRefreshToken: encrypted.ciphertext,
            refreshTokenIv: encrypted.iv,
            refreshTokenTag: encrypted.tag,
          }
        : {}),
      status: CalendarConnectionStatus.CONNECTED,
      lastError: null,
    },
    create: {
      orgId: params.orgId,
      userId: params.userId,
      provider: CalendarProvider.GOOGLE,
      accountEmail,
      encryptedRefreshToken: encrypted!.ciphertext,
      refreshTokenIv: encrypted!.iv,
      refreshTokenTag: encrypted!.tag,
      calendarIds: ["primary"],
      status: CalendarConnectionStatus.CONNECTED,
    },
  });

  await prisma.auditLog.create({
    data: {
      orgId: params.orgId,
      actorId: params.userId,
      action: "calendar.connected",
      entity: "CalendarConnection",
      entityId: connection.id,
      details: { provider: "GOOGLE", accountEmail },
    },
  });

  // Warm BusyBlock cache immediately
  const now = new Date();
  await refreshConnectionBusyBlocks(connection.id, now, addDays(now, SYNC_HORIZON_DAYS));

  // Register push watch channel automatically when running on HTTPS
  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim() ?? "";
  const webhookSecret = process.env.GOOGLE_WEBHOOK_SECRET?.trim() ?? "";
  if (appUrl.startsWith("https://") && webhookSecret) {
    await registerOrRenewWatchChannel(connection.id, tokens.accessToken, appUrl, webhookSecret);
  }

  return connection;
}

async function getValidAccessTokenForConnection(connection: {
  id: string;
  orgId: string;
  userId: string;
  encryptedRefreshToken: string | null;
  refreshTokenIv: string | null;
  refreshTokenTag: string | null;
}): Promise<string> {
  const prisma = getPrisma();

  if (!connection.encryptedRefreshToken || !connection.refreshTokenIv || !connection.refreshTokenTag) {
    throw new GoogleTokenRevokedError("Missing encrypted refresh token.");
  }

  const refreshToken = decryptToken({
    ciphertext: connection.encryptedRefreshToken,
    iv: connection.refreshTokenIv,
    tag: connection.refreshTokenTag,
  });

  try {
    return await refreshGoogleAccessToken(refreshToken);
  } catch (err) {
    if (err instanceof GoogleTokenRevokedError) {
      await prisma.calendarConnection.update({
        where: { id: connection.id },
        data: {
          status: CalendarConnectionStatus.REVOKED,
          lastError: err.message,
        },
      });
      await prisma.auditLog.create({
        data: {
          orgId: connection.orgId,
          actorId: connection.userId,
          action: "calendar.token_revoked",
          entity: "CalendarConnection",
          entityId: connection.id,
          details: { message: err.message },
        },
      });
    }
    throw err;
  }
}

async function registerOrRenewWatchChannel(
  connectionId: string,
  accessToken: string,
  httpsAppUrl: string,
  webhookSecret: string,
) {
  const prisma = getPrisma();
  const channelId = crypto.randomUUID();
  const webhookUrl = `${httpsAppUrl.replace(/\/+$/, "")}/api/webhooks/google-calendar`;

  try {
    const watch = await watchGoogleCalendarEvents({
      accessToken,
      channelId,
      webhookUrl,
      webhookToken: webhookSecret,
    });
    await prisma.calendarConnection.update({
      where: { id: connectionId },
      data: {
        watchChannelId: channelId,
        watchResourceId: watch.resourceId,
        watchExpiresAt: watch.expiration,
      },
    });
  } catch (err) {
    // Non-fatal: 15-min polling cron keeps BusyBlock fresh if watch cannot register
    await prisma.calendarConnection.update({
      where: { id: connectionId },
      data: {
        lastError: err instanceof Error ? `Watch setup skipped: ${err.message}` : "Watch setup skipped",
      },
    });
  }
}

export async function refreshConnectionBusyBlocks(
  connectionId: string,
  fromUtc: Date,
  toUtc: Date,
): Promise<{ ok: boolean; count: number; revoked?: boolean }> {
  const prisma = getPrisma();
  const connection = await prisma.calendarConnection.findUnique({
    where: { id: connectionId },
  });
  if (!connection || connection.provider !== CalendarProvider.GOOGLE) {
    return { ok: false, count: 0 };
  }

  try {
    const accessToken = await getValidAccessTokenForConnection(connection);
    const periods = await queryGoogleFreeBusy({
      accessToken,
      calendarIds: parseCalendarIds(connection.calendarIds),
      timeMinUtc: fromUtc,
      timeMaxUtc: toUtc,
    });

    await prisma.$transaction(async (tx) => {
      await tx.busyBlock.deleteMany({
        where: {
          orgId: connection.orgId,
          connectionId: connection.id,
          startAt: { lt: toUtc },
          endAt: { gt: fromUtc },
        },
      });

      if (periods.length > 0) {
        await tx.busyBlock.createMany({
          data: periods.map((p) => ({
            orgId: connection.orgId,
            connectionId: connection.id,
            userId: connection.userId,
            startAt: new Date(p.start),
            endAt: new Date(p.end),
          })),
        });
      }

      await tx.calendarConnection.update({
        where: { id: connection.id },
        data: {
          status: CalendarConnectionStatus.CONNECTED,
          lastSyncedAt: new Date(),
          lastError: null,
        },
      });
    });

    return { ok: true, count: periods.length };
  } catch (err) {
    if (err instanceof GoogleTokenRevokedError) {
      return { ok: false, count: 0, revoked: true };
    }
    await prisma.calendarConnection.update({
      where: { id: connection.id },
      data: {
        status: CalendarConnectionStatus.ERROR,
        lastError: err instanceof Error ? err.message : "Calendar sync failed",
      },
    });
    return { ok: false, count: 0 };
  }
}

/**
 * Returns cached BusyBlocks for the given rep userIds.
 * Refreshes from Google only when cache is older than 10 minutes (or forceRefresh is true).
 * Never calls Google on every page view!
 */
export async function getBusyForReps(
  orgId: string,
  repUserIds: string[],
  fromUtc: Date,
  toUtc: Date,
  options?: { forceRefresh?: boolean },
) {
  const prisma = getPrisma();
  if (repUserIds.length === 0) {
    return {
      busyBlocks: [] as Array<{ userId: string; startAt: Date; endAt: Date }>,
      connectedUserIds: new Set<string>(),
      revokedUserIds: new Set<string>(),
    };
  }

  const connections = await prisma.calendarConnection.findMany({
    where: {
      orgId,
      userId: { in: repUserIds },
      provider: CalendarProvider.GOOGLE,
    },
  });

  const nowMs = Date.now();
  const stale = connections.filter(
    (c) =>
      c.status === CalendarConnectionStatus.CONNECTED &&
      (options?.forceRefresh ||
        !c.lastSyncedAt ||
        nowMs - c.lastSyncedAt.getTime() > BUSY_CACHE_TTL_MS),
  );

  if (stale.length > 0) {
    await Promise.allSettled(
      stale.map((c) => refreshConnectionBusyBlocks(c.id, fromUtc, toUtc)),
    );
  }

  const refreshedConnections =
    stale.length > 0
      ? await prisma.calendarConnection.findMany({
          where: { orgId, userId: { in: repUserIds }, provider: CalendarProvider.GOOGLE },
        })
      : connections;

  const connectedUserIds = new Set<string>();
  const revokedUserIds = new Set<string>();
  for (const c of refreshedConnections) {
    if (c.status === CalendarConnectionStatus.CONNECTED) connectedUserIds.add(c.userId);
    if (c.status === CalendarConnectionStatus.REVOKED) revokedUserIds.add(c.userId);
  }

  const busyBlocks = await prisma.busyBlock.findMany({
    where: {
      orgId,
      userId: { in: repUserIds },
      startAt: { lt: toUtc },
      endAt: { gt: fromUtc },
    },
    select: { userId: true, startAt: true, endAt: true },
  });

  return { busyBlocks, connectedUserIds, revokedUserIds };
}

/**
 * Live pre-confirm free/busy re-check for a single rep's exact slot window (with buffers).
 * Throws if the rep now has a conflicting busy block on Google Calendar.
 */
export async function recheckRepFreeBusyLive(params: {
  orgId: string;
  hostUserId: string;
  windowStartUtc: Date;
  windowEndUtc: Date;
}): Promise<{ checked: boolean; busy: boolean }> {
  const prisma = getPrisma();
  const conn = await prisma.calendarConnection.findUnique({
    where: {
      orgId_userId_provider: {
        orgId: params.orgId,
        userId: params.hostUserId,
        provider: CalendarProvider.GOOGLE,
      },
    },
  });

  if (!conn || conn.status !== CalendarConnectionStatus.CONNECTED) {
    return { checked: false, busy: false };
  }

  const accessToken = await getValidAccessTokenForConnection(conn);
  const periods = await queryGoogleFreeBusy({
    accessToken,
    calendarIds: parseCalendarIds(conn.calendarIds),
    timeMinUtc: params.windowStartUtc,
    timeMaxUtc: params.windowEndUtc,
  });

  return { checked: true, busy: periods.length > 0 };
}

export async function createGoogleBookingEvent(params: {
  orgId: string;
  hostUserId: string;
  summary: string;
  description: string;
  startUtc: Date;
  endUtc: Date;
  prospectEmail: string;
}): Promise<{ googleEventId: string | null; warning?: string }> {
  const prisma = getPrisma();
  const conn = await prisma.calendarConnection.findUnique({
    where: {
      orgId_userId_provider: {
        orgId: params.orgId,
        userId: params.hostUserId,
        provider: CalendarProvider.GOOGLE,
      },
    },
  });

  if (!conn || conn.status !== CalendarConnectionStatus.CONNECTED) {
    return {
      googleEventId: null,
      warning: "Rep has not connected Google Calendar yet — booking saved in DemandFlow Connect.",
    };
  }

  try {
    const accessToken = await getValidAccessTokenForConnection(conn);
    const created = await insertGoogleCalendarEvent({
      accessToken,
      summary: params.summary,
      description: params.description,
      startUtc: params.startUtc,
      endUtc: params.endUtc,
      attendeeEmails: [params.prospectEmail],
    });
    return { googleEventId: created.id };
  } catch (err) {
    return {
      googleEventId: null,
      warning:
        err instanceof Error
          ? `Booking saved, but Google Calendar sync failed: ${err.message}`
          : "Booking saved, but Google Calendar sync failed.",
    };
  }
}

export async function updateGoogleBookingEvent(params: {
  orgId: string;
  hostUserId: string;
  googleEventId: string | null;
  startUtc: Date;
  endUtc: Date;
  summary?: string;
  description?: string;
}): Promise<{ synced: boolean; warning?: string }> {
  if (!params.googleEventId) {
    return { synced: false };
  }

  const prisma = getPrisma();
  const conn = await prisma.calendarConnection.findUnique({
    where: {
      orgId_userId_provider: {
        orgId: params.orgId,
        userId: params.hostUserId,
        provider: CalendarProvider.GOOGLE,
      },
    },
  });

  if (!conn || conn.status !== CalendarConnectionStatus.CONNECTED) {
    return { synced: false, warning: "Google Calendar not connected — updated in DemandFlow Connect only." };
  }

  try {
    const accessToken = await getValidAccessTokenForConnection(conn);
    await patchGoogleCalendarEvent({
      accessToken,
      eventId: params.googleEventId,
      startUtc: params.startUtc,
      endUtc: params.endUtc,
      summary: params.summary,
      description: params.description,
    });
    return { synced: true };
  } catch (err) {
    return {
      synced: false,
      warning:
        err instanceof Error
          ? `Booking rescheduled, but Google Calendar sync failed: ${err.message}`
          : "Booking rescheduled, but Google Calendar sync failed.",
    };
  }
}

export async function cancelGoogleBookingEvent(params: {
  orgId: string;
  hostUserId: string;
  googleEventId: string | null;
}): Promise<{ synced: boolean; warning?: string }> {
  if (!params.googleEventId) {
    return { synced: false };
  }

  const prisma = getPrisma();
  const conn = await prisma.calendarConnection.findUnique({
    where: {
      orgId_userId_provider: {
        orgId: params.orgId,
        userId: params.hostUserId,
        provider: CalendarProvider.GOOGLE,
      },
    },
  });

  if (!conn || conn.status !== CalendarConnectionStatus.CONNECTED) {
    return { synced: false, warning: "Google Calendar not connected — cancelled in DemandFlow Connect only." };
  }

  try {
    const accessToken = await getValidAccessTokenForConnection(conn);
    await deleteGoogleCalendarEvent({
      accessToken,
      eventId: params.googleEventId,
    });
    return { synced: true };
  } catch (err) {
    return {
      synced: false,
      warning:
        err instanceof Error
          ? `Booking cancelled, but Google Calendar removal failed: ${err.message}`
          : "Booking cancelled, but Google Calendar removal failed.",
    };
  }
}

export async function handleGoogleWebhookNotification(channelId: string) {
  const prisma = getPrisma();
  const connection = await prisma.calendarConnection.findUnique({
    where: { watchChannelId: channelId },
  });
  if (!connection) return { found: false };

  const now = new Date();
  const res = await refreshConnectionBusyBlocks(
    connection.id,
    now,
    addDays(now, SYNC_HORIZON_DAYS),
  );
  return { found: true, ...res };
}

export async function syncAllActiveCalendarConnections() {
  const prisma = getPrisma();
  const now = new Date();
  const horizon = addDays(now, SYNC_HORIZON_DAYS);

  const connections = await prisma.calendarConnection.findMany({
    where: {
      provider: CalendarProvider.GOOGLE,
      status: CalendarConnectionStatus.CONNECTED,
    },
  });

  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim() ?? "";
  const webhookSecret = process.env.GOOGLE_WEBHOOK_SECRET?.trim() ?? "";
  const renewThreshold = new Date(now.getTime() + 24 * 60 * 60 * 1000);

  let synced = 0;
  let renewed = 0;
  let revoked = 0;

  for (const conn of connections) {
    const result = await refreshConnectionBusyBlocks(conn.id, now, horizon);
    if (result.ok) synced += 1;
    if (result.revoked) revoked += 1;

    if (
      result.ok &&
      appUrl.startsWith("https://") &&
      webhookSecret &&
      (!conn.watchExpiresAt || conn.watchExpiresAt < renewThreshold)
    ) {
      try {
        const accessToken = await getValidAccessTokenForConnection(conn);
        await registerOrRenewWatchChannel(conn.id, accessToken, appUrl, webhookSecret);
        renewed += 1;
      } catch {
        // non-fatal
      }
    }
  }

  return { total: connections.length, synced, renewed, revoked };
}

export async function listOrgCalendarConnections(session: SessionLike | null) {
  const actor = requireRole(session, ["ADMIN", "CAMPAIGN_MANAGER", "REP", "AGENT", "CLIENT_VIEWER"]);
  const prisma = getPrisma();

  const connections = await prisma.calendarConnection.findMany({
    where: { orgId: actor.orgId, provider: CalendarProvider.GOOGLE },
    include: {
      user: { select: { id: true, name: true, email: true, role: true, avatarColor: true } },
      _count: { select: { busyBlocks: true } },
    },
    orderBy: { updatedAt: "desc" },
  });

  return {
    actor,
    myConnection: connections.find((c) => c.userId === actor.id) ?? null,
    connections: connections.map((c) => ({
      id: c.id,
      userId: c.userId,
      userName: c.user.name ?? c.user.email,
      userEmail: c.user.email,
      userRole: c.user.role,
      avatarColor: c.user.avatarColor,
      accountEmail: c.accountEmail,
      status: c.status,
      lastSyncedAt: c.lastSyncedAt ? c.lastSyncedAt.toISOString() : null,
      lastError: c.lastError,
      busyBlocksCount: c._count.busyBlocks,
    })),
  };
}

export async function disconnectOwnGoogleCalendar(session: SessionLike | null) {
  const actor = requireRole(session, ["ADMIN", "CAMPAIGN_MANAGER", "REP"]);
  const prisma = getPrisma();

  const existing = await prisma.calendarConnection.findUnique({
    where: {
      orgId_userId_provider: {
        orgId: actor.orgId,
        userId: actor.id,
        provider: CalendarProvider.GOOGLE,
      },
    },
  });
  if (!existing) return { disconnected: false };

  await prisma.calendarConnection.delete({ where: { id: existing.id } });
  await prisma.auditLog.create({
    data: {
      orgId: actor.orgId,
      actorId: actor.id,
      action: "calendar.disconnected",
      entity: "CalendarConnection",
      entityId: existing.id,
      details: { accountEmail: existing.accountEmail },
    },
  });
  return { disconnected: true };
}
