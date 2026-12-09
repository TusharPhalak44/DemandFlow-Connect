import { NotificationType } from "@prisma/client";
import { z } from "zod";
import { getPrisma } from "@/lib/db";
import {
  requireRole,
  type SessionLike,
} from "@/features/auth/server/permissions";
import type { AppRole } from "@/features/auth/lib/roles";
import { sendDigestSummaryEmail } from "@/features/emails/server/mailer";

const ALL_ROLES: readonly AppRole[] = [
  "ADMIN",
  "CAMPAIGN_MANAGER",
  "REP",
  "AGENT",
  "CLIENT_VIEWER",
];

const NotificationSettingsSchema = z.object({
  slackWebhookUrl: z.string().max(500).nullable().optional(),
  digestEmailEnabled: z.boolean(),
});

export function validateSlackWebhookUrl(raw: string | null | undefined): string | null {
  if (!raw || !raw.trim()) return null;
  const trimmed = raw.trim();
  const parsed = new URL(trimmed);
  if (parsed.protocol !== "https:") {
    throw new Error("Slack webhook URL must use https://.");
  }
  return parsed.toString();
}

export async function createNotificationsForUsers(params: {
  orgId: string;
  userIds: string[];
  type: NotificationType;
  title: string;
  body: string;
  href?: string | null;
}) {
  const uniqueIds = Array.from(new Set(params.userIds.filter(Boolean)));
  if (uniqueIds.length === 0) return;

  const prisma = getPrisma();
  await prisma.notification.createMany({
    data: uniqueIds.map((userId) => ({
      orgId: params.orgId,
      userId,
      type: params.type,
      title: params.title,
      body: params.body,
      href: params.href ?? null,
    })),
  });
}

export async function listNotificationsForActor(session: SessionLike | null) {
  const actor = requireRole(session, ALL_ROLES);
  const prisma = getPrisma();

  const items = await prisma.notification.findMany({
    where: { orgId: actor.orgId, userId: actor.id },
    orderBy: { createdAt: "desc" },
    take: 25,
  });

  const unreadCount = items.filter((n) => n.readAt === null).length;

  return {
    unreadCount,
    notifications: items.map((n) => ({
      id: n.id,
      type: n.type,
      title: n.title,
      body: n.body,
      href: n.href,
      readAt: n.readAt ? n.readAt.toISOString() : null,
      createdAt: n.createdAt.toISOString(),
    })),
  };
}

export async function markNotificationsReadForActor(
  session: SessionLike | null,
  notificationId?: string | null,
) {
  const actor = requireRole(session, ALL_ROLES);
  const prisma = getPrisma();

  if (notificationId) {
    await prisma.notification.updateMany({
      where: {
        id: notificationId,
        orgId: actor.orgId,
        userId: actor.id,
      },
      data: { readAt: new Date() },
    });
  } else {
    await prisma.notification.updateMany({
      where: {
        orgId: actor.orgId,
        userId: actor.id,
        readAt: null,
      },
      data: { readAt: new Date() },
    });
  }

  return { ok: true };
}

export async function getOrgNotificationSettings(session: SessionLike | null) {
  const actor = requireRole(session, ["ADMIN"]);
  const prisma = getPrisma();
  const org = await prisma.organization.findUnique({
    where: { id: actor.orgId },
    select: {
      slackWebhookUrl: true,
      digestEmailEnabled: true,
    },
  });

  return {
    slackWebhookUrl: org?.slackWebhookUrl ?? "",
    digestEmailEnabled: org?.digestEmailEnabled ?? true,
    envSlackConfigured: Boolean(process.env.SLACK_WEBHOOK_URL?.trim()),
  };
}

export async function updateOrgNotificationSettings(
  session: SessionLike | null,
  rawBody: unknown,
) {
  const actor = requireRole(session, ["ADMIN"]);
  const parsed = NotificationSettingsSchema.parse(rawBody);
  const safeWebhook = validateSlackWebhookUrl(parsed.slackWebhookUrl);
  const prisma = getPrisma();

  const updated = await prisma.organization.update({
    where: { id: actor.orgId },
    data: {
      slackWebhookUrl: safeWebhook,
      digestEmailEnabled: parsed.digestEmailEnabled,
    },
    select: {
      slackWebhookUrl: true,
      digestEmailEnabled: true,
    },
  });

  await prisma.auditLog.create({
    data: {
      orgId: actor.orgId,
      actorId: actor.id,
      action: "org.notifications_updated",
      entity: "Organization",
      entityId: actor.orgId,
      details: {
        slackConfigured: Boolean(updated.slackWebhookUrl),
        digestEmailEnabled: updated.digestEmailEnabled,
      },
    },
  });

  return updated;
}

export async function runDigestForOrgs(orgId?: string) {
  const prisma = getPrisma();
  const now = new Date();
  const since24h = new Date(now.getTime() - 24 * 3_600_000);
  const dateLabel = now.toISOString().slice(0, 10);

  const orgs = await prisma.organization.findMany({
    where: orgId ? { id: orgId } : {},
    select: {
      id: true,
      name: true,
      slackWebhookUrl: true,
      digestEmailEnabled: true,
    },
  });

  const results: Array<{
    orgId: string;
    newBookings: number;
    noShows: number;
    overdueActionItems: number;
    slackStatus: string;
    emailsSent: number;
    emailMode: "resend" | "pending_setup" | "disabled";
  }> = [];

  for (const org of orgs) {
    const [newBookings, noShows, overdueItems, admins] = await Promise.all([
      prisma.booking.findMany({
        where: { orgId: org.id, createdAt: { gte: since24h } },
        include: { contact: { select: { name: true, company: true } } },
        take: 25,
      }),
      prisma.booking.findMany({
        where: {
          orgId: org.id,
          status: "NO_SHOW",
          updatedAt: { gte: since24h },
        },
        include: { contact: { select: { name: true } } },
        take: 25,
      }),
      prisma.bookingActionItem.findMany({
        where: {
          orgId: org.id,
          completed: false,
          dueDate: { lt: now },
        },
        take: 25,
      }),
      prisma.user.findMany({
        where: { orgId: org.id, role: "ADMIN", status: "ACTIVE" },
        select: { id: true, name: true, email: true },
      }),
    ]);

    const highlights: Array<{ label: string; detail: string }> = [
      ...newBookings.slice(0, 3).map((b) => ({
        label: "New Booking",
        detail: `${b.contact.name}${b.contact.company ? ` (${b.contact.company})` : ""}`,
      })),
      ...noShows.slice(0, 3).map((b) => ({
        label: "No-Show",
        detail: `${b.contact.name} — follow up to reschedule`,
      })),
      ...overdueItems.slice(0, 4).map((item) => ({
        label: "Overdue Action Item",
        detail: `${item.title} (Owner: ${item.ownerName})`,
      })),
    ];

    if (overdueItems.length > 0 && admins.length > 0) {
      await createNotificationsForUsers({
        orgId: org.id,
        userIds: admins.map((a) => a.id),
        type: NotificationType.OVERDUE_ACTION_ITEM,
        title: `${overdueItems.length} overdue action item${overdueItems.length === 1 ? "" : "s"}`,
        body: overdueItems[0]!.title,
        href: "/follow-ups",
      });
    }

    let slackStatus = "skipped";
    const webhookUrl =
      org.slackWebhookUrl?.trim() || process.env.SLACK_WEBHOOK_URL?.trim();
    if (webhookUrl) {
      try {
        const res = await fetch(webhookUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: `DemandFlow Connect Daily Digest (${org.name} · ${dateLabel}): ${newBookings.length} new bookings, ${noShows.length} no-shows, ${overdueItems.length} overdue action items.`,
          }),
        });
        slackStatus = res.ok ? "sent" : `http_${res.status}`;
      } catch {
        slackStatus = "error";
      }
    }

    let emailsSent = 0;
    let emailMode: "resend" | "pending_setup" | "disabled" = org.digestEmailEnabled
      ? "pending_setup"
      : "disabled";
    if (org.digestEmailEnabled) {
      for (const admin of admins) {
        const res = await sendDigestSummaryEmail({
          to: admin.email,
          recipientName: admin.name ?? admin.email,
          orgName: org.name,
          dateLabel,
          newBookingsCount: newBookings.length,
          noShowsCount: noShows.length,
          overdueActionItemsCount: overdueItems.length,
          highlights,
        });
        if (res.mode === "resend") {
          emailsSent += 1;
          emailMode = "resend";
        }
      }
    }

    results.push({
      orgId: org.id,
      newBookings: newBookings.length,
      noShows: noShows.length,
      overdueActionItems: overdueItems.length,
      slackStatus,
      emailsSent,
      emailMode,
    });
  }

  return { processedOrgs: results.length, results };
}
