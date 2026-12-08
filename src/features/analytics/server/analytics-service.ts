import type { Prisma } from "@prisma/client";
import { getPrisma } from "@/lib/db";
import {
  requireRole,
  type SessionLike,
} from "@/features/auth/server/permissions";
import type { AppRole } from "@/features/auth/lib/roles";
import {
  computeAnalyticsReport,
  type AnalyticsBookingRecord,
  type AnalyticsReport,
} from "../lib/compute-analytics";

const ANALYTICS_ROLES: readonly AppRole[] = [
  "ADMIN",
  "CAMPAIGN_MANAGER",
  "REP",
  "AGENT",
  "CLIENT_VIEWER",
];

export interface AnalyticsFilterInput {
  from?: string | null;
  to?: string | null;
  clientId?: string | null;
  campaignId?: string | null;
  repId?: string | null;
  agentId?: string | null;
  timezone?: string | null;
}

export interface AnalyticsPageData {
  report: AnalyticsReport;
  viewerRole: AppRole;
  filters: {
    clients: Array<{ id: string; label: string }>;
    campaigns: Array<{ id: string; label: string }>;
    reps: Array<{ id: string; label: string }>;
    agents: Array<{ id: string; label: string }>;
  };
}

function parseDateBound(raw: string | null | undefined, endOfDay = false): Date | null {
  if (!raw || !raw.trim()) return null;
  const iso =
    raw.length === 10
      ? `${raw}T${endOfDay ? "23:59:59.999" : "00:00:00.000"}Z`
      : raw;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
}

export async function getAnalyticsForActor(
  session: SessionLike | null,
  input: AnalyticsFilterInput = {},
): Promise<AnalyticsPageData> {
  const actor = requireRole(session, ANALYTICS_ROLES);
  const prisma = getPrisma();

  const dbUser = await prisma.user.findUnique({
    where: { id: actor.id },
    select: { clientId: true, timezone: true },
  });

  const viewerTimezone = input.timezone || dbUser?.timezone || "Asia/Kolkata";
  const fromDate = parseDateBound(input.from, false);
  const toDate = parseDateBound(input.to, true);

  // Strict RBAC + tenant + CLIENT_VIEWER scoping
  let roleWhere: Prisma.BookingWhereInput = { orgId: actor.orgId };
  let clientFilterScope: Prisma.ClientWhereInput = {
    orgId: actor.orgId,
    archivedAt: null,
  };

  if (actor.role === "CLIENT_VIEWER") {
    const allowedClientId = dbUser?.clientId ?? "00000000-0000-0000-0000-000000000000";
    roleWhere = {
      orgId: actor.orgId,
      campaign: { clientId: allowedClientId },
    };
    clientFilterScope = { orgId: actor.orgId, id: allowedClientId };
  } else if (actor.role === "CAMPAIGN_MANAGER") {
    roleWhere = {
      orgId: actor.orgId,
      OR: [
        { hostUserId: actor.id },
        { campaign: { client: { managerId: actor.id } } },
      ],
    };
    clientFilterScope = {
      orgId: actor.orgId,
      archivedAt: null,
      managerId: actor.id,
    };
  } else if (actor.role === "REP") {
    roleWhere = { orgId: actor.orgId, hostUserId: actor.id };
  } else if (actor.role === "AGENT") {
    roleWhere = {
      orgId: actor.orgId,
      OR: [
        { bookedByUserId: actor.id },
        { campaign: { members: { some: { userId: actor.id } } } },
      ],
    };
  }

  const bookingWhere: Prisma.BookingWhereInput = {
    AND: [
      roleWhere,
      ...(fromDate ? [{ startAt: { gte: fromDate } }] : []),
      ...(toDate ? [{ startAt: { lte: toDate } }] : []),
      ...(input.clientId && actor.role !== "CLIENT_VIEWER"
        ? [{ campaign: { clientId: input.clientId } }]
        : []),
      ...(input.campaignId ? [{ campaignId: input.campaignId }] : []),
      ...(input.repId ? [{ hostUserId: input.repId }] : []),
      ...(input.agentId ? [{ bookedByUserId: input.agentId }] : []),
    ],
  };

  const [bookings, clients, campaigns, users] = await Promise.all([
    prisma.booking.findMany({
      where: bookingWhere,
      include: {
        campaign: {
          select: {
            id: true,
            code: true,
            name: true,
            client: { select: { id: true, code: true, name: true } },
          },
        },
        meetingType: { select: { id: true, name: true } },
        host: { select: { id: true, name: true, email: true } },
        bookedBy: { select: { id: true, name: true, email: true } },
        deals: { select: { stage: true } },
      },
      orderBy: { startAt: "desc" },
      take: 1000,
    }),
    prisma.client.findMany({
      where: clientFilterScope,
      select: { id: true, code: true, name: true },
      orderBy: { code: "asc" },
    }),
    prisma.campaign.findMany({
      where: {
        orgId: actor.orgId,
        archivedAt: null,
        ...(actor.role === "CLIENT_VIEWER"
          ? { clientId: dbUser?.clientId ?? "00000000-0000-0000-0000-000000000000" }
          : actor.role === "CAMPAIGN_MANAGER"
            ? { client: { managerId: actor.id } }
            : {}),
      },
      select: { id: true, code: true, name: true },
      orderBy: { code: "asc" },
    }),
    prisma.user.findMany({
      where: { orgId: actor.orgId, status: "ACTIVE" },
      select: { id: true, name: true, email: true, role: true },
      orderBy: { name: "asc" },
    }),
  ]);

  const records: AnalyticsBookingRecord[] = bookings.map((b) => ({
    id: b.id,
    status: b.status,
    createdAt: b.createdAt,
    startAt: b.startAt,
    clientId: b.campaign?.client.id ?? null,
    clientLabel: b.campaign
      ? `${b.campaign.client.code} · ${b.campaign.client.name}`
      : "Direct Public Booking",
    campaignId: b.campaign?.id ?? null,
    campaignLabel: b.campaign
      ? `${b.campaign.code} · ${b.campaign.name}`
      : b.meetingType?.name ?? "Direct Meeting Type",
    repId: b.host.id,
    repLabel: b.host.name ?? b.host.email,
    agentId: b.bookedBy?.id ?? null,
    agentLabel: b.bookedBy
      ? (b.bookedBy.name ?? b.bookedBy.email)
      : "Self-Booked (Public)",
    hasQualifiedConversion: b.deals.some(
      (d) =>
        d.stage === "QUALIFIED" ||
        d.stage === "PROPOSAL" ||
        d.stage === "CLOSED_WON",
    ),
  }));

  const report = computeAnalyticsReport(records, viewerTimezone);

  return {
    report,
    viewerRole: actor.role,
    filters: {
      clients: clients.map((c) => ({ id: c.id, label: `${c.code} · ${c.name}` })),
      campaigns: campaigns.map((c) => ({
        id: c.id,
        label: `${c.code} · ${c.name}`,
      })),
      reps: users
        .filter((u) => ["ADMIN", "CAMPAIGN_MANAGER", "REP"].includes(u.role))
        .map((u) => ({ id: u.id, label: u.name ?? u.email })),
      agents: users
        .filter((u) => ["ADMIN", "CAMPAIGN_MANAGER", "AGENT"].includes(u.role))
        .map((u) => ({ id: u.id, label: u.name ?? u.email })),
    },
  };
}
