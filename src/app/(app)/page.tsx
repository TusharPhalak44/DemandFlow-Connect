import { redirect } from "next/navigation";
import { formatInTimeZone } from "date-fns-tz";
import { CampaignMemberRole } from "@prisma/client";
import { auth } from "@/auth";
import { getPrisma } from "@/lib/db";
import { requireRole } from "@/features/auth/server/permissions";
import {
  buildRoleBookingWhere,
  buildRoleCampaignWhere,
  buildRoleClientWhere,
} from "@/features/auth/server/rbac-scope";
import type { CampaignColorId } from "@/lib/tokens";
import {
  DashboardClient,
  type DashboardData,
} from "@/features/dashboard/components/dashboard-client";

export const dynamic = "force-dynamic";

function clampColor(val: number | null | undefined): CampaignColorId {
  return (((Math.abs((val ?? 1) - 1) % 12) + 1) as CampaignColorId);
}

export default async function HomeDashboardPage() {
  const session = await auth();
  if (!session?.user) {
    redirect("/signin");
  }

  // Client viewers land directly in their strictly isolated Client Portal
  if (session.user.role === "CLIENT_VIEWER") {
    redirect("/portal");
  }

  const actor = requireRole(session, [
    "ADMIN",
    "CAMPAIGN_MANAGER",
    "REP",
    "AGENT",
  ]);
  const prisma = getPrisma();
  const orgId = actor.orgId;
  const now = new Date();
  const startOfWindow = new Date(now.getTime() - 2 * 60 * 60 * 1000);
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  let agentCampaignIds: string[] = [];
  if (actor.role === "AGENT") {
    const memberships = await prisma.campaignMember.findMany({
      where: { orgId, userId: actor.id, memberRole: CampaignMemberRole.AGENT },
      select: { campaignId: true },
    });
    agentCampaignIds = memberships.map((m) => m.campaignId);
  }

  const scopeCtx = { actor, agentCampaignIds };
  const bookingScope = buildRoleBookingWhere(scopeCtx);
  const clientScope = buildRoleClientWhere(scopeCtx);
  const campaignScope = buildRoleCampaignWhere(scopeCtx);

  const [
    org,
    dbUser,
    clientCount,
    liveCampaignCount,
    liveCallsCount,
    upcomingBookings,
    recentBookings,
    pendingMoms,
    pendingMomsTotalCount,
    overdueActions,
  ] = await Promise.all([
    prisma.organization.findUnique({ where: { id: orgId }, select: { name: true } }),
    prisma.user.findUnique({
      where: { id: actor.id },
      select: { name: true, username: true, timezone: true },
    }),
    prisma.client.count({ where: clientScope }),
    prisma.campaign.count({ where: { AND: [campaignScope, { status: "LIVE" }] } }),
    prisma.booking.count({ where: { AND: [bookingScope, { status: "IN_PROGRESS" }] } }),
    prisma.booking.findMany({
      where: {
        AND: [
          bookingScope,
          {
            status: { in: ["CONFIRMED", "IN_PROGRESS"] },
            endAt: { gte: startOfWindow },
          },
        ],
      },
      orderBy: { startAt: "asc" },
      take: 6,
      include: {
        contact: { select: { name: true, company: true } },
        host: { select: { name: true, email: true, avatarColor: true } },
        campaign: { select: { code: true, name: true, colorId: true } },
        meetingType: { select: { name: true, colorId: true, durationMin: true } },
      },
    }),
    prisma.booking.findMany({
      where: { AND: [bookingScope, { createdAt: { gte: thirtyDaysAgo } }] },
      select: { status: true, createdAt: true, startAt: true },
    }),
    prisma.meetingMom.findMany({
      where: { orgId, approvedAt: null, booking: bookingScope },
      orderBy: { createdAt: "desc" },
      take: 4,
      include: {
        booking: {
          include: {
            contact: { select: { name: true, company: true } },
            campaign: { select: { code: true, name: true, colorId: true } },
            meetingType: { select: { name: true, colorId: true } },
            actionItems: { select: { id: true } },
          },
        },
      },
    }),
    prisma.meetingMom.count({
      where: { orgId, approvedAt: null, booking: bookingScope },
    }),
    prisma.bookingActionItem.findMany({
      where: {
        orgId,
        completed: false,
        dueDate: { lt: now },
        booking: bookingScope,
      },
      orderBy: { dueDate: "asc" },
      take: 5,
      include: {
        booking: {
          include: {
            contact: { select: { name: true, company: true } },
          },
        },
      },
    }),
  ]);

  const tz = dbUser?.timezone || "Asia/Kolkata";
  const displayName = dbUser?.name || session.user.name || session.user.email;
  const firstName = displayName.split(/\s+/)[0] || "there";

  const completedCount = recentBookings.filter((b) => b.status === "COMPLETED").length;
  const noShowCount = recentBookings.filter((b) => b.status === "NO_SHOW").length;
  const resolvedCount = completedCount + noShowCount;
  const showRatePct = resolvedCount > 0 ? (completedCount / resolvedCount) * 100 : null;

  const nonCancelled = recentBookings.filter((b) => b.status !== "CANCELLED");
  const avgLeadTimeDays =
    nonCancelled.length > 0
      ? nonCancelled.reduce(
          (sum, b) =>
            sum +
            Math.max(0, (b.startAt.getTime() - b.createdAt.getTime()) / (24 * 60 * 60 * 1000)),
          0,
        ) / nonCancelled.length
      : null;

  const bookingsThisWeek = recentBookings.filter(
    (b) => b.status !== "CANCELLED" && b.createdAt >= sevenDaysAgo,
  ).length;

  const weeklyBuckets = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now.getTime() - (6 - i) * 24 * 60 * 60 * 1000);
    const key = formatInTimeZone(d, tz, "yyyy-MM-dd");
    const count = recentBookings.filter(
      (b) =>
        b.status !== "CANCELLED" &&
        formatInTimeZone(b.createdAt, tz, "yyyy-MM-dd") === key,
    ).length;
    return {
      day: formatInTimeZone(d, tz, "EEE"),
      dateLabel: formatInTimeZone(d, tz, "MMM d"),
      count,
    };
  });

  const data: DashboardData = {
    firstName,
    orgName: org?.name ?? "TaRaj Global",
    todayLabel: formatInTimeZone(now, tz, "EEE, MMM d, yyyy"),
    timezone: tz,
    liveCampaignCount,
    clientCount,
    liveCallsCount,
    bookingsThisWeek,
    showRatePct,
    avgLeadTimeDays,
    pendingMomsCount: pendingMomsTotalCount,
    publicPageHref: dbUser?.username
      ? `/meet/${dbUser.username}`
      : "/settings/meeting-types",
    publicPageLabel: dbUser?.username ? "My booking page" : "Set up booking page",
    agentDeskHref: "/meetings",
    upcomingMeetings: upcomingBookings.map((b) => ({
      id: b.id,
      title: b.campaign?.name ?? b.meetingType?.name ?? "Scheduled Meeting",
      campaignCode: b.campaign?.code ?? null,
      colorId: clampColor(b.campaign?.colorId ?? b.meetingType?.colorId ?? 1),
      prospectName: b.contact.name,
      prospectCompany: b.contact.company,
      hostName: b.host.name ?? b.host.email,
      hostAvatarColor: clampColor(b.host.avatarColor),
      startTimeLabel: formatInTimeZone(b.startAt, tz, "h:mm a"),
      dateLabel: formatInTimeZone(b.startAt, tz, "MMM d"),
      durationMin:
        b.meetingType?.durationMin ??
        Math.max(15, Math.round((b.endAt.getTime() - b.startAt.getTime()) / 60000)),
      status: b.status,
    })),
    pendingMoms: pendingMoms.map((m) => ({
      id: m.id,
      bookingId: m.bookingId,
      meetingTitle:
        m.booking.campaign?.name ?? m.booking.meetingType?.name ?? "Meeting Notes",
      campaignCode: m.booking.campaign?.code ?? null,
      colorId: clampColor(m.booking.campaign?.colorId ?? m.booking.meetingType?.colorId ?? 1),
      prospectCompany: m.booking.contact.company ?? m.booking.contact.name,
      summary: m.summary,
      createdLabel: formatInTimeZone(m.createdAt, tz, "MMM d · h:mm a"),
      decisionsCount: Array.isArray(m.decisions) ? m.decisions.length : 0,
      actionItemsCount: m.booking.actionItems.length,
    })),
    overdueFollowUps: overdueActions.map((a) => ({
      id: a.id,
      bookingId: a.bookingId,
      title: a.title,
      ownerName: a.ownerName,
      prospectName: a.booking.contact.name,
      prospectCompany: a.booking.contact.company,
      dueLabel: a.dueDate ? formatInTimeZone(a.dueDate, tz, "MMM d") : "Overdue",
    })),
    weeklyBuckets,
  };

  return <DashboardClient data={data} />;
}
