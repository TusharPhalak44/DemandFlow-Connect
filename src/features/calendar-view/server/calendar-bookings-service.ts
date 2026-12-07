import { BookingStatus, CampaignMemberRole } from "@prisma/client";
import { getPrisma } from "@/lib/db";
import { requireRole, type SessionLike } from "@/features/auth/server/permissions";

export interface CalendarBookingItem {
  id: string;
  startAt: string;
  endAt: string;
  status: BookingStatus;
  prospectName: string;
  prospectEmail: string;
  company: string | null;
  hostId: string;
  hostName: string;
  hostAvatarColor: number;
  campaignId: string | null;
  campaignCode: string;
  campaignName: string;
  campaignColorId: number;
  clientId: string | null;
  clientCode: string;
  clientName: string;
  googleEventId: string | null;
  rescheduleCount: number;
}

export interface MasterCalendarFilterOptions {
  clients: Array<{ id: string; code: string; name: string }>;
  campaigns: Array<{
    id: string;
    code: string;
    name: string;
    colorId: number;
    clientId: string;
  }>;
  reps: Array<{ id: string; name: string; email: string; avatarColor: number }>;
}

export interface MasterCalendarResponse {
  actor: {
    id: string;
    name: string;
    role: string;
    timezone: string;
  };
  filters: MasterCalendarFilterOptions;
  bookings: CalendarBookingItem[];
}

export async function getMasterCalendarData(params: {
  session: SessionLike | null;
  fromUtc: Date;
  toUtc: Date;
  clientId?: string;
  campaignId?: string;
  repId?: string;
  status?: string;
}): Promise<MasterCalendarResponse> {
  const actor = requireRole(params.session, [
    "ADMIN",
    "CAMPAIGN_MANAGER",
    "REP",
    "AGENT",
    "CLIENT_VIEWER",
  ]);
  const prisma = getPrisma();

  const userRecord = await prisma.user.findUnique({
    where: { id: actor.id },
    select: { timezone: true },
  });
  const tz = userRecord?.timezone || "Asia/Kolkata";

  // 1. Scope available clients & campaigns strictly by RBAC role
  let agentCampaignIds: string[] = [];
  if (actor.role === "AGENT") {
    const memberships = await prisma.campaignMember.findMany({
      where: {
        orgId: actor.orgId,
        userId: actor.id,
        memberRole: CampaignMemberRole.AGENT,
      },
      select: { campaignId: true },
    });
    agentCampaignIds = memberships.map((m) => m.campaignId);
  }

  const clientWhere =
    actor.role === "CAMPAIGN_MANAGER"
      ? { orgId: actor.orgId, managerId: actor.id, archivedAt: null }
      : actor.role === "AGENT"
        ? {
            orgId: actor.orgId,
            archivedAt: null,
            campaigns: { some: { id: { in: agentCampaignIds } } },
          }
        : { orgId: actor.orgId, archivedAt: null };

  const campaignWhere =
    actor.role === "CAMPAIGN_MANAGER"
      ? {
          orgId: actor.orgId,
          archivedAt: null,
          client: { managerId: actor.id, archivedAt: null },
        }
      : actor.role === "AGENT"
        ? { orgId: actor.orgId, archivedAt: null, id: { in: agentCampaignIds } }
        : actor.role === "REP"
          ? {
              orgId: actor.orgId,
              archivedAt: null,
              members: { some: { userId: actor.id, memberRole: CampaignMemberRole.REP } },
            }
          : { orgId: actor.orgId, archivedAt: null };

  const [clients, campaigns, reps] = await Promise.all([
    prisma.client.findMany({
      where: clientWhere,
      orderBy: { code: "asc" },
      select: { id: true, code: true, name: true },
    }),
    prisma.campaign.findMany({
      where: campaignWhere,
      orderBy: { code: "asc" },
      select: { id: true, code: true, name: true, colorId: true, clientId: true },
    }),
    prisma.user.findMany({
      where: {
        orgId: actor.orgId,
        ...(actor.role === "REP"
          ? { id: actor.id }
          : {
              OR: [
                { role: "REP" },
                { campaignMembers: { some: { memberRole: CampaignMemberRole.REP } } },
              ],
            }),
      },
      orderBy: { name: "asc" },
      select: { id: true, name: true, email: true, avatarColor: true },
    }),
  ]);

  // 2. Build strict booking query combining RBAC scope + user filter selections
  const statusFilter =
    params.status &&
    params.status !== "ALL" &&
    Object.values(BookingStatus).includes(params.status as BookingStatus)
      ? (params.status as BookingStatus)
      : undefined;

  const rbacBookingFilter =
    actor.role === "CAMPAIGN_MANAGER"
      ? { campaign: { client: { managerId: actor.id } } }
      : actor.role === "REP"
        ? { hostUserId: actor.id }
        : actor.role === "AGENT"
          ? {
              OR: [
                ...(agentCampaignIds.length > 0
                  ? [{ campaignId: { in: agentCampaignIds } }]
                  : []),
                { bookedByUserId: actor.id },
              ],
            }
          : {};

  const bookingsRaw = await prisma.booking.findMany({
    where: {
      orgId: actor.orgId,
      startAt: { lt: params.toUtc },
      endAt: { gt: params.fromUtc },
      ...rbacBookingFilter,
      ...(params.clientId && params.clientId !== "ALL"
        ? { campaign: { clientId: params.clientId } }
        : {}),
      ...(params.campaignId && params.campaignId !== "ALL"
        ? { campaignId: params.campaignId }
        : {}),
      ...(params.repId && params.repId !== "ALL"
        ? { hostUserId: params.repId }
        : {}),
      ...(statusFilter ? { status: statusFilter } : {}),
    },
    orderBy: { startAt: "asc" },
    include: {
      contact: { select: { name: true, email: true, company: true } },
      host: { select: { id: true, name: true, email: true, avatarColor: true } },
      campaign: {
        select: {
          id: true,
          code: true,
          name: true,
          colorId: true,
          client: { select: { id: true, code: true, name: true } },
        },
      },
    },
  });

  return {
    actor: {
      id: actor.id,
      name: actor.name ?? actor.email,
      role: actor.role,
      timezone: tz,
    },
    filters: {
      clients,
      campaigns,
      reps: reps.map((r) => ({
        id: r.id,
        name: r.name ?? r.email,
        email: r.email,
        avatarColor: r.avatarColor,
      })),
    },
    bookings: bookingsRaw.map((b) => ({
      id: b.id,
      startAt: b.startAt.toISOString(),
      endAt: b.endAt.toISOString(),
      status: b.status,
      prospectName: b.contact.name,
      prospectEmail: b.contact.email,
      company: b.contact.company,
      hostId: b.host.id,
      hostName: b.host.name ?? b.host.email,
      hostAvatarColor: b.host.avatarColor,
      campaignId: b.campaign?.id ?? null,
      campaignCode: b.campaign?.code ?? "MEETING",
      campaignName: b.campaign?.name ?? "Scheduled Session",
      campaignColorId: b.campaign?.colorId ?? 1,
      clientId: b.campaign?.client?.id ?? null,
      clientCode: b.campaign?.client?.code ?? "—",
      clientName: b.campaign?.client?.name ?? "TaRaj Global",
      googleEventId: b.googleEventId,
      rescheduleCount: b.rescheduleCount,
    })),
  };
}
