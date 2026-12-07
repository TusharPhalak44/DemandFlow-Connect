import { addDays, subDays } from "date-fns";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import { BookingStatus, CampaignMemberRole } from "@prisma/client";
import { getPrisma } from "@/lib/db";
import { requireRole, type SessionLike } from "@/features/auth/server/permissions";

export interface AgentDashboardCampaign {
  id: string;
  code: string;
  name: string;
  status: string;
  colorId: number;
  bookingSlug: string;
  clientCode: string;
  clientName: string;
  durationMin: number;
  bufferBefore: number;
  assignmentMode: string;
  repsCount: number;
  bookingsCount: number;
}

export interface AgentDashboardBooking {
  id: string;
  startAt: string;
  endAt: string;
  status: string;
  prospectName: string;
  prospectEmail: string;
  company: string | null;
  hostName: string;
  hostAvatarColor: number;
  campaignCode: string;
  campaignName: string;
  campaignColorId: number;
  clientName: string;
}

export interface AgentDashboardActivity {
  id: string;
  action: string;
  entityId: string;
  actorName: string;
  createdAt: string;
  summary: string;
}

export interface AgentDashboardData {
  actor: {
    id: string;
    name: string;
    email: string;
    role: string;
    timezone: string;
  };
  stats: {
    bookedToday: number;
    bookedThisWeek: number;
    confirmedActive: number;
    completedCount: number;
    noShowCount: number;
    showRatePct: number | null;
    rescheduledOrCancelled: number;
  };
  campaigns: AgentDashboardCampaign[];
  todaysBookings: AgentDashboardBooking[];
  upcomingBookings: AgentDashboardBooking[];
  recentActivity: AgentDashboardActivity[];
}

export async function getAgentDashboardData(
  session: SessionLike | null,
): Promise<AgentDashboardData> {
  const actor = requireRole(session, ["ADMIN", "CAMPAIGN_MANAGER", "REP", "AGENT"]);
  const prisma = getPrisma();
  const now = new Date();
  const userRecord = await prisma.user.findUnique({
    where: { id: actor.id },
    select: { timezone: true },
  });
  const tz = userRecord?.timezone || "Asia/Kolkata";

  // Compute start/end of "today" in the signed-in user's timezone
  const todayIso = formatInTimeZone(now, tz, "yyyy-MM-dd");
  const todayStartUtc = fromZonedTime(`${todayIso}T00:00:00`, tz);
  const todayEndUtc = fromZonedTime(`${todayIso}T23:59:59.999`, tz);
  const weekStartUtc = subDays(todayStartUtc, 7);
  const upcomingHorizonUtc = addDays(todayEndUtc, 7);

  // Scope campaigns strictly by role
  const campaignWhere =
    actor.role === "AGENT"
      ? {
          orgId: actor.orgId,
          archivedAt: null,
          members: {
            some: { userId: actor.id, memberRole: CampaignMemberRole.AGENT },
          },
        }
      : actor.role === "CAMPAIGN_MANAGER"
        ? {
            orgId: actor.orgId,
            archivedAt: null,
            client: { managerId: actor.id, archivedAt: null },
          }
        : actor.role === "REP"
          ? {
              orgId: actor.orgId,
              archivedAt: null,
              members: {
                some: { userId: actor.id, memberRole: CampaignMemberRole.REP },
              },
            }
          : {
              orgId: actor.orgId,
              archivedAt: null,
            };

  const campaignsRaw = await prisma.campaign.findMany({
    where: campaignWhere,
    orderBy: [{ status: "asc" }, { updatedAt: "desc" }],
    include: {
      client: { select: { code: true, name: true } },
      rules: { select: { durationMin: true, bufferBefore: true, assignmentMode: true } },
      members: { select: { memberRole: true } },
      _count: { select: { bookings: true } },
    },
  });

  const scopedCampaignIds = campaignsRaw.map((c) => c.id);

  // Scope bookings strictly by role
  const bookingWhere =
    actor.role === "AGENT"
      ? {
          orgId: actor.orgId,
          OR: [
            ...(scopedCampaignIds.length > 0
              ? [{ campaignId: { in: scopedCampaignIds } }]
              : []),
            { bookedByUserId: actor.id },
          ],
        }
      : actor.role === "CAMPAIGN_MANAGER"
        ? {
            orgId: actor.orgId,
            campaign: { client: { managerId: actor.id } },
          }
        : actor.role === "REP"
          ? {
              orgId: actor.orgId,
              hostUserId: actor.id,
            }
          : {
              orgId: actor.orgId,
            };

  const [allScopedBookings, activityLogs] = await Promise.all([
    prisma.booking.findMany({
      where: bookingWhere,
      orderBy: { startAt: "asc" },
      include: {
        contact: { select: { name: true, email: true, company: true } },
        host: { select: { name: true, email: true, avatarColor: true } },
        campaign: {
          select: {
            code: true,
            name: true,
            colorId: true,
            client: { select: { name: true } },
          },
        },
      },
    }),
    prisma.auditLog.findMany({
      where: {
        orgId: actor.orgId,
        entity: "Booking",
        ...(actor.role === "AGENT" ? { actorId: actor.id } : {}),
      },
      orderBy: { createdAt: "desc" },
      take: 15,
      include: {
        actor: { select: { name: true, email: true } },
      },
    }),
  ]);

  const scopedBookingIdSet = new Set(allScopedBookings.map((b) => b.id));

  // Stats
  let bookedToday = 0;
  let bookedThisWeek = 0;
  let confirmedActive = 0;
  let completedCount = 0;
  let noShowCount = 0;
  let rescheduledOrCancelled = 0;

  for (const b of allScopedBookings) {
    if (b.createdAt >= todayStartUtc && b.createdAt <= todayEndUtc) {
      bookedToday += 1;
    }
    if (b.createdAt >= weekStartUtc) {
      bookedThisWeek += 1;
    }
    if (b.status === BookingStatus.CONFIRMED) {
      confirmedActive += 1;
    }
    if (b.status === BookingStatus.COMPLETED) {
      completedCount += 1;
    }
    if (b.status === BookingStatus.NO_SHOW) {
      noShowCount += 1;
    }
    if (b.status === BookingStatus.CANCELLED || b.rescheduleCount > 0) {
      rescheduledOrCancelled += 1;
    }
  }

  const outcomeTotal = completedCount + noShowCount;
  const showRatePct =
    outcomeTotal > 0 ? Math.round((completedCount / outcomeTotal) * 100) : null;

  const mapBooking = (b: (typeof allScopedBookings)[number]): AgentDashboardBooking => ({
    id: b.id,
    startAt: b.startAt.toISOString(),
    endAt: b.endAt.toISOString(),
    status: b.status,
    prospectName: b.contact.name,
    prospectEmail: b.contact.email,
    company: b.contact.company,
    hostName: b.host.name ?? b.host.email,
    hostAvatarColor: b.host.avatarColor,
    campaignCode: b.campaign?.code ?? "MEETING",
    campaignName: b.campaign?.name ?? "Scheduled Session",
    campaignColorId: b.campaign?.colorId ?? 1,
    clientName: b.campaign?.client?.name ?? "TaRaj Global",
  });

  const todaysBookings = allScopedBookings
    .filter((b) => b.startAt >= todayStartUtc && b.startAt <= todayEndUtc)
    .map(mapBooking);

  const upcomingBookings = allScopedBookings
    .filter(
      (b) =>
        b.startAt > todayEndUtc &&
        b.startAt <= upcomingHorizonUtc &&
        b.status === BookingStatus.CONFIRMED,
    )
    .slice(0, 8)
    .map(mapBooking);

  const filteredActivity: AgentDashboardActivity[] = activityLogs
    .filter((l) => actor.role === "ADMIN" || scopedBookingIdSet.has(l.entityId))
    .slice(0, 10)
    .map((l) => {
      const details =
        l.details && typeof l.details === "object"
          ? (l.details as Record<string, unknown>)
          : {};
      const campaignCode =
        typeof details.campaignCode === "string" ? details.campaignCode : "";
      const prospectEmail =
        typeof details.prospectEmail === "string" ? details.prospectEmail : "";
      const suffix = [campaignCode, prospectEmail].filter(Boolean).join(" · ");

      const verb =
        l.action === "booking.created"
          ? "Booked meeting"
          : l.action === "booking.rescheduled"
            ? "Rescheduled meeting"
            : l.action === "booking.cancelled"
              ? "Cancelled booking"
              : l.action === "booking.marked_completed"
                ? "Marked completed"
                : l.action === "booking.marked_no_show"
                  ? "Marked no-show"
                  : l.action;

      return {
        id: l.id,
        action: l.action,
        entityId: l.entityId,
        actorName: l.actor?.name ?? l.actor?.email ?? "Email Link",
        createdAt: l.createdAt.toISOString(),
        summary: suffix ? `${verb} (${suffix})` : verb,
      };
    });

  return {
    actor: {
      id: actor.id,
      name: actor.name ?? actor.email,
      email: actor.email,
      role: actor.role,
      timezone: tz,
    },
    stats: {
      bookedToday,
      bookedThisWeek,
      confirmedActive,
      completedCount,
      noShowCount,
      showRatePct,
      rescheduledOrCancelled,
    },
    campaigns: campaignsRaw.map((c) => ({
      id: c.id,
      code: c.code,
      name: c.name,
      status: c.status,
      colorId: c.colorId,
      bookingSlug: c.bookingSlug,
      clientCode: c.client.code,
      clientName: c.client.name,
      durationMin: c.rules?.durationMin ?? 30,
      bufferBefore: c.rules?.bufferBefore ?? 10,
      assignmentMode: c.rules?.assignmentMode ?? "AGENT_PICKS",
      repsCount: c.members.filter((m) => m.memberRole === CampaignMemberRole.REP).length,
      bookingsCount: c._count.bookings,
    })),
    todaysBookings,
    upcomingBookings,
    recentActivity: filteredActivity,
  };
}
