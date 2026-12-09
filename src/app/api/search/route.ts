import { NextResponse } from "next/server";
import { CampaignMemberRole } from "@prisma/client";
import { auth } from "@/auth";
import { getPrisma } from "@/lib/db";
import { AuthError, requireRole } from "@/features/auth/server/permissions";
import {
  buildRoleBookingWhere,
  buildRoleCampaignWhere,
  buildRoleClientWhere,
} from "@/features/auth/server/rbac-scope";

export async function GET() {
  try {
    const session = await auth();
    const actor = requireRole(session, [
      "ADMIN",
      "CAMPAIGN_MANAGER",
      "REP",
      "AGENT",
      "CLIENT_VIEWER",
    ]);
    const prisma = getPrisma();

    let assignedClientId: string | null = null;
    let agentCampaignIds: string[] = [];

    const actorUser = await prisma.user.findUnique({
      where: { id: actor.id },
      select: { clientId: true, username: true },
    });
    assignedClientId = actorUser?.clientId ?? null;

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

    const scopeCtx = { actor, assignedClientId, agentCampaignIds };
    const now = new Date();

    const [clients, campaigns, bookings, team] = await Promise.all([
      actor.role === "CLIENT_VIEWER"
        ? Promise.resolve([])
        : prisma.client.findMany({
            where: buildRoleClientWhere(scopeCtx),
            orderBy: { code: "asc" },
            take: 12,
            select: {
              id: true,
              code: true,
              name: true,
              industry: true,
              _count: {
                select: {
                  campaigns: { where: { archivedAt: null, status: "LIVE" } },
                },
              },
            },
          }),
      prisma.campaign.findMany({
        where: buildRoleCampaignWhere(scopeCtx),
        orderBy: { createdAt: "desc" },
        take: 12,
        select: {
          id: true,
          code: true,
          name: true,
          status: true,
          bookingSlug: true,
          colorId: true,
          client: { select: { name: true } },
        },
      }),
      prisma.booking.findMany({
        where: {
          AND: [
            buildRoleBookingWhere(scopeCtx),
            {
              status: { in: ["CONFIRMED", "IN_PROGRESS", "RESCHEDULED"] },
              endAt: { gte: now },
            },
          ],
        },
        orderBy: { startAt: "asc" },
        take: 8,
        select: {
          id: true,
          startAt: true,
          contact: { select: { name: true, company: true } },
          campaign: { select: { code: true, name: true } },
          meetingType: { select: { name: true } },
        },
      }),
      actor.role === "ADMIN"
        ? prisma.user.findMany({
            where: { orgId: actor.orgId, status: "ACTIVE" },
            orderBy: { name: "asc" },
            take: 8,
            select: { id: true, name: true, email: true, role: true },
          })
        : Promise.resolve([]),
    ]);

    return NextResponse.json({
      role: actor.role,
      publicBookingHref: actorUser?.username
        ? `/meet/${actorUser.username}`
        : "/settings/meeting-types",
      clients: clients.map((c) => ({
        id: c.id,
        code: c.code,
        name: c.name,
        industry: c.industry ?? "",
        activeCampaigns: c._count.campaigns,
      })),
      campaigns: campaigns.map((c) => ({
        id: c.id,
        code: c.code,
        name: c.name,
        status: c.status,
        bookingSlug: c.bookingSlug,
        colorId: c.colorId,
        clientName: c.client.name,
      })),
      meetings: bookings.map((b) => ({
        id: b.id,
        title: b.campaign
          ? `${b.campaign.code} · ${b.campaign.name}`
          : b.meetingType?.name ?? "Scheduled Meeting",
        prospectName: b.contact.name,
        prospectCompany: b.contact.company ?? "",
        startIso: b.startAt.toISOString(),
      })),
      team: team.map((u) => ({
        id: u.id,
        name: u.name ?? u.email,
        email: u.email,
        role: u.role,
      })),
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Search unavailable" },
      { status: 500 },
    );
  }
}
