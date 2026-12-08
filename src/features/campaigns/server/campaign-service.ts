import {
  AssignmentMode,
  CampaignMemberRole,
  CampaignStatus,
  CampaignType,
  IntakeFieldType,
} from "@prisma/client";
import { getPrisma } from "@/lib/db";
import {
  CAMPAIGN_WRITE_ROLES,
  requireRole,
  type SessionLike,
} from "@/features/auth/server/permissions";
import { assertCanEditClient } from "@/features/clients/server/client-service";
import { withUniqueRetry } from "@/features/clients/server/tx-retry";
import {
  generateBookingSlug,
  generateNextCampaignCode,
} from "@/features/clients/lib/codes";
import {
  createCampaignSchema,
  saveIntakeFieldsSchema,
  updateCampaignBasicsSchema,
  updateCampaignRulesSchema,
  updateCampaignTeamSchema,
  updateLinkExpirySchema,
  type CreateCampaignInput,
  type SaveIntakeFieldsInput,
  type UpdateCampaignBasicsInput,
  type UpdateCampaignRulesInput,
  type UpdateCampaignTeamInput,
  type UpdateLinkExpiryInput,
  type WorkingHoursMap,
} from "@/features/campaigns/lib/schemas";

export const DEFAULT_WORKING_HOURS: WorkingHoursMap = {
  mon: { enabled: true, start: "09:00", end: "18:30" },
  tue: { enabled: true, start: "09:00", end: "18:30" },
  wed: { enabled: true, start: "09:00", end: "18:30" },
  thu: { enabled: true, start: "09:00", end: "18:30" },
  fri: { enabled: true, start: "09:00", end: "17:30" },
  sat: { enabled: false, start: "09:00", end: "13:00" },
  sun: { enabled: false, start: "09:00", end: "13:00" },
};

export async function listOrgCampaigns(session: SessionLike | null, includeArchived = false) {
  const actor = requireRole(session, [
    "ADMIN",
    "CAMPAIGN_MANAGER",
    "REP",
    "AGENT",
    "CLIENT_VIEWER",
  ]);
  const prisma = getPrisma();

  const [campaigns, clients] = await Promise.all([
    prisma.campaign.findMany({
      where: {
        orgId: actor.orgId,
        ...(includeArchived ? {} : { archivedAt: null }),
      },
      include: {
        client: { select: { id: true, code: true, name: true, managerId: true } },
        rules: true,
        members: {
          include: {
            user: { select: { id: true, name: true, avatarColor: true } },
          },
        },
      },
      orderBy: [{ archivedAt: "asc" }, { code: "asc" }],
    }),
    prisma.client.findMany({
      where: { orgId: actor.orgId, archivedAt: null },
      select: { id: true, code: true, name: true, managerId: true },
      orderBy: { code: "asc" },
    }),
  ]);

  const editableClients = clients.filter(
    (c) =>
      actor.role === "ADMIN" ||
      (actor.role === "CAMPAIGN_MANAGER" && c.managerId === actor.id),
  );

  return {
    actor,
    editableClients,
    campaigns: campaigns.map((cp) => ({
      id: cp.id,
      clientId: cp.client.id,
      clientCode: cp.client.code,
      clientName: cp.client.name,
      code: cp.code,
      name: cp.name,
      type: cp.type,
      status: cp.status,
      colorId: cp.colorId,
      bookingSlug: cp.bookingSlug,
      linkExpiresAt: cp.linkExpiresAt ? cp.linkExpiresAt.toISOString() : null,
      archivedAt: cp.archivedAt ? cp.archivedAt.toISOString() : null,
      durationMin: cp.rules?.durationMin ?? 30,
      bufferBefore: cp.rules?.bufferBefore ?? 10,
      timezone: cp.rules?.timezone ?? "Asia/Kolkata",
      assignmentMode: cp.rules?.assignmentMode ?? "AGENT_PICKS",
      reps: cp.members
        .filter((m) => m.memberRole === "REP")
        .map((m) => ({
          id: m.user.id,
          name: m.user.name ?? "Rep",
          avatarColor: m.user.avatarColor,
        })),
      agentsCount: cp.members.filter((m) => m.memberRole === "AGENT").length,
      canEdit:
        actor.role === "ADMIN" ||
        (actor.role === "CAMPAIGN_MANAGER" && cp.client.managerId === actor.id),
    })),
  };
}

export async function getCampaignBuilderData(session: SessionLike | null, campaignId: string) {
  const actor = requireRole(session, [
    "ADMIN",
    "CAMPAIGN_MANAGER",
    "REP",
    "AGENT",
    "CLIENT_VIEWER",
  ]);
  const prisma = getPrisma();

  const [campaign, orgUsers] = await Promise.all([
    prisma.campaign.findFirst({
      where: { id: campaignId, orgId: actor.orgId },
      include: {
        client: { select: { id: true, code: true, name: true, managerId: true } },
        rules: true,
        members: true,
        intakeFields: { orderBy: { order: "asc" } },
        slugHistory: { orderBy: { expiredAt: "desc" }, take: 8 },
      },
    }),
    prisma.user.findMany({
      where: { orgId: actor.orgId },
      select: { id: true, name: true, email: true, role: true, avatarColor: true },
      orderBy: { name: "asc" },
    }),
  ]);

  if (!campaign) return null;

  const canEdit =
    actor.role === "ADMIN" ||
    (actor.role === "CAMPAIGN_MANAGER" && campaign.client.managerId === actor.id);

  return {
    actor,
    canEdit,
    orgUsers: orgUsers.map((u) => ({
      id: u.id,
      name: u.name ?? u.email,
      email: u.email,
      role: u.role,
      avatarColor: u.avatarColor,
    })),
    campaign: {
      id: campaign.id,
      clientId: campaign.client.id,
      clientCode: campaign.client.code,
      clientName: campaign.client.name,
      code: campaign.code,
      name: campaign.name,
      type: campaign.type,
      status: campaign.status,
      colorId: campaign.colorId,
      startDate: campaign.startDate.toISOString(),
      endDate: campaign.endDate ? campaign.endDate.toISOString() : null,
      bookingSlug: campaign.bookingSlug,
      linkExpiresAt: campaign.linkExpiresAt ? campaign.linkExpiresAt.toISOString() : null,
      archivedAt: campaign.archivedAt ? campaign.archivedAt.toISOString() : null,
      momTemplateType: campaign.momTemplateType,
      momTemplateConfig: campaign.momTemplateConfig,
      rules: {
        durationMin: campaign.rules?.durationMin ?? 30,
        bufferBefore: campaign.rules?.bufferBefore ?? 10,
        bufferAfter: campaign.rules?.bufferAfter ?? 10,
        minNoticeMin: campaign.rules?.minNoticeMin ?? 240,
        maxDaysAhead: campaign.rules?.maxDaysAhead ?? 14,
        dailyCapPerRep: campaign.rules?.dailyCapPerRep ?? 8,
        timezone: campaign.rules?.timezone ?? "Asia/Kolkata",
        assignmentMode: campaign.rules?.assignmentMode ?? "AGENT_PICKS",
        workingHours:
          (campaign.rules?.workingHours as WorkingHoursMap | null) ?? DEFAULT_WORKING_HOURS,
        blackoutDates: (campaign.rules?.blackoutDates as string[] | null) ?? [],
      },
      reps: campaign.members
        .filter((m) => m.memberRole === "REP")
        .map((m) => ({ userId: m.userId, weight: m.weight })),
      agentIds: campaign.members
        .filter((m) => m.memberRole === "AGENT")
        .map((m) => m.userId),
      intakeFields: campaign.intakeFields.map((f) => ({
        id: f.id,
        label: f.label,
        type: f.type,
        required: f.required,
        options: Array.isArray(f.options) ? (f.options as string[]) : [],
        order: f.order,
      })),
      slugHistory: campaign.slugHistory.map((h) => ({
        id: h.id,
        slug: h.slug,
        expiredAt: h.expiredAt.toISOString(),
      })),
    },
  };
}

export async function createOrgCampaign(
  session: SessionLike | null,
  rawInput: CreateCampaignInput,
) {
  const actor = requireRole(session, CAMPAIGN_WRITE_ROLES);
  const input = createCampaignSchema.parse(rawInput);
  const prisma = getPrisma();

  const client = await prisma.client.findUnique({ where: { id: input.clientId } });
  if (!client || client.archivedAt) {
    throw new Error("Active client not found.");
  }
  assertCanEditClient(actor, client);

  return withUniqueRetry(async () => {
    return prisma.$transaction(async (tx) => {
      const existing = await tx.campaign.findMany({
        where: { orgId: actor.orgId, clientId: client.id },
        select: { code: true },
      });
      const code = generateNextCampaignCode(
        client.code,
        existing.map((e) => e.code),
      );
      const bookingSlug = generateBookingSlug(code);

      const created = await tx.campaign.create({
        data: {
          orgId: actor.orgId,
          clientId: client.id,
          code,
          name: input.name,
          type: input.type as CampaignType,
          status: CampaignStatus.DRAFT,
          startDate: new Date(input.startDate),
          endDate: input.endDate ? new Date(input.endDate) : null,
          bookingSlug,
          colorId: input.colorId,
          rules: {
            create: {
              orgId: actor.orgId,
              durationMin: 30,
              bufferBefore: 10,
              bufferAfter: 10,
              minNoticeMin: 240,
              maxDaysAhead: 14,
              dailyCapPerRep: 8,
              workingHours: DEFAULT_WORKING_HOURS,
              timezone: "Asia/Kolkata",
              blackoutDates: [],
              assignmentMode: AssignmentMode.AGENT_PICKS,
            },
          },
          intakeFields: {
            create: [
              { orgId: actor.orgId, label: "Prospect Name", type: IntakeFieldType.TEXT, required: true, order: 0 },
              { orgId: actor.orgId, label: "Company", type: IntakeFieldType.TEXT, required: true, order: 1 },
              { orgId: actor.orgId, label: "Work Email", type: IntakeFieldType.EMAIL, required: true, order: 2 },
              { orgId: actor.orgId, label: "Phone", type: IntakeFieldType.PHONE, required: false, order: 3 },
              { orgId: actor.orgId, label: "Qualification Notes", type: IntakeFieldType.TEXTAREA, required: false, order: 4 },
            ],
          },
        },
      });

      await tx.auditLog.create({
        data: {
          orgId: actor.orgId,
          actorId: actor.id,
          action: "campaign.created",
          entity: "Campaign",
          entityId: created.id,
          details: { code: created.code, name: created.name, bookingSlug: created.bookingSlug },
        },
      });

      return created;
    });
  }, 5);
}

async function getEditableCampaign(session: SessionLike | null, campaignId: string) {
  const actor = requireRole(session, CAMPAIGN_WRITE_ROLES);
  const prisma = getPrisma();
  const campaign = await prisma.campaign.findUnique({
    where: { id: campaignId },
    include: { client: { select: { orgId: true, managerId: true } } },
  });
  if (!campaign) throw new Error("Campaign not found.");
  assertCanEditClient(actor, campaign.client);
  return { actor, prisma, campaign };
}

export async function updateCampaignBasics(
  session: SessionLike | null,
  rawInput: UpdateCampaignBasicsInput,
) {
  const input = updateCampaignBasicsSchema.parse(rawInput);
  const { actor, prisma, campaign } = await getEditableCampaign(session, input.campaignId);

  const updated = await prisma.campaign.update({
    where: { id: campaign.id },
    data: {
      name: input.name,
      type: input.type as CampaignType,
      status: input.status as CampaignStatus,
      colorId: input.colorId,
      startDate: new Date(input.startDate),
      endDate: input.endDate ? new Date(input.endDate) : null,
    },
  });

  await prisma.auditLog.create({
    data: {
      orgId: actor.orgId,
      actorId: actor.id,
      action: "campaign.basics_updated",
      entity: "Campaign",
      entityId: updated.id,
      details: { code: updated.code, status: updated.status, colorId: updated.colorId },
    },
  });

  return updated;
}

export async function updateCampaignTeam(
  session: SessionLike | null,
  rawInput: UpdateCampaignTeamInput,
) {
  const input = updateCampaignTeamSchema.parse(rawInput);
  const { actor, prisma, campaign } = await getEditableCampaign(session, input.campaignId);

  await prisma.$transaction(async (tx) => {
    await tx.campaignMember.deleteMany({
      where: { orgId: actor.orgId, campaignId: campaign.id },
    });

    const rows = [
      ...input.reps.map((r) => ({
        orgId: actor.orgId,
        campaignId: campaign.id,
        userId: r.userId,
        memberRole: CampaignMemberRole.REP,
        weight: r.weight,
      })),
      ...input.agentIds.map((userId) => ({
        orgId: actor.orgId,
        campaignId: campaign.id,
        userId,
        memberRole: CampaignMemberRole.AGENT,
        weight: 1,
      })),
    ];

    if (rows.length > 0) {
      await tx.campaignMember.createMany({ data: rows, skipDuplicates: true });
    }

    await tx.auditLog.create({
      data: {
        orgId: actor.orgId,
        actorId: actor.id,
        action: "campaign.team_updated",
        entity: "Campaign",
        entityId: campaign.id,
        details: { reps: input.reps.length, agents: input.agentIds.length },
      },
    });
  });

  return { ok: true };
}

export async function updateCampaignRules(
  session: SessionLike | null,
  rawInput: UpdateCampaignRulesInput,
) {
  const input = updateCampaignRulesSchema.parse(rawInput);
  const { actor, prisma, campaign } = await getEditableCampaign(session, input.campaignId);

  await prisma.campaignRules.upsert({
    where: { campaignId: campaign.id },
    update: {
      durationMin: input.durationMin,
      bufferBefore: input.bufferBefore,
      bufferAfter: input.bufferAfter,
      minNoticeMin: input.minNoticeMin,
      maxDaysAhead: input.maxDaysAhead,
      dailyCapPerRep: input.dailyCapPerRep,
      timezone: input.timezone,
      assignmentMode: input.assignmentMode as AssignmentMode,
      workingHours: input.workingHours,
      blackoutDates: input.blackoutDates,
    },
    create: {
      orgId: actor.orgId,
      campaignId: campaign.id,
      durationMin: input.durationMin,
      bufferBefore: input.bufferBefore,
      bufferAfter: input.bufferAfter,
      minNoticeMin: input.minNoticeMin,
      maxDaysAhead: input.maxDaysAhead,
      dailyCapPerRep: input.dailyCapPerRep,
      timezone: input.timezone,
      assignmentMode: input.assignmentMode as AssignmentMode,
      workingHours: input.workingHours,
      blackoutDates: input.blackoutDates,
    },
  });

  await prisma.auditLog.create({
    data: {
      orgId: actor.orgId,
      actorId: actor.id,
      action: "campaign.rules_updated",
      entity: "Campaign",
      entityId: campaign.id,
      details: {
        durationMin: input.durationMin,
        assignmentMode: input.assignmentMode,
        timezone: input.timezone,
      },
    },
  });

  return { ok: true };
}

export async function saveCampaignIntakeFields(
  session: SessionLike | null,
  rawInput: SaveIntakeFieldsInput,
) {
  const input = saveIntakeFieldsSchema.parse(rawInput);
  const { actor, prisma, campaign } = await getEditableCampaign(session, input.campaignId);

  await prisma.$transaction(async (tx) => {
    await tx.intakeField.deleteMany({
      where: { orgId: actor.orgId, campaignId: campaign.id },
    });

    await tx.intakeField.createMany({
      data: input.fields.map((f, index) => ({
        orgId: actor.orgId,
        campaignId: campaign.id,
        label: f.label,
        type: f.type as IntakeFieldType,
        required: f.required,
        options: f.type === "SELECT" ? f.options : undefined,
        order: index,
      })),
    });

    await tx.auditLog.create({
      data: {
        orgId: actor.orgId,
        actorId: actor.id,
        action: "campaign.intake_updated",
        entity: "Campaign",
        entityId: campaign.id,
        details: { fieldCount: input.fields.length },
      },
    });
  });

  return { ok: true };
}

/**
 * Rotates a campaign's bookingSlug inside a transaction:
 * - Saves the previous slug to CampaignSlugHistory so visits to the old URL
 *   render a clean "Link expired" page instead of a generic 404.
 * - Retries on unique slug conflict (P2002).
 */
export async function rotateCampaignSlug(session: SessionLike | null, campaignId: string) {
  const { actor, prisma, campaign } = await getEditableCampaign(session, campaignId);

  const rotated = await withUniqueRetry(async () => {
    return prisma.$transaction(async (tx) => {
      const current = await tx.campaign.findUnique({ where: { id: campaign.id } });
      if (!current) throw new Error("Campaign not found.");

      const newSlug = generateBookingSlug(current.code);
      const now = new Date();

      await tx.campaignSlugHistory.upsert({
        where: { slug: current.bookingSlug },
        update: { expiredAt: now },
        create: {
          orgId: actor.orgId,
          campaignId: current.id,
          slug: current.bookingSlug,
          expiredAt: now,
        },
      });

      const updated = await tx.campaign.update({
        where: { id: current.id },
        data: { bookingSlug: newSlug },
      });

      await tx.auditLog.create({
        data: {
          orgId: actor.orgId,
          actorId: actor.id,
          action: "campaign.slug_rotated",
          entity: "Campaign",
          entityId: current.id,
          details: { previousSlug: current.bookingSlug, newSlug },
        },
      });

      return updated;
    });
  }, 5);

  return { bookingSlug: rotated.bookingSlug };
}

export async function updateCampaignLinkExpiry(
  session: SessionLike | null,
  rawInput: UpdateLinkExpiryInput,
) {
  const input = updateLinkExpirySchema.parse(rawInput);
  const { actor, prisma, campaign } = await getEditableCampaign(session, input.campaignId);

  const updated = await prisma.campaign.update({
    where: { id: campaign.id },
    data: {
      linkExpiresAt: input.linkExpiresAt ? new Date(input.linkExpiresAt) : null,
    },
  });

  await prisma.auditLog.create({
    data: {
      orgId: actor.orgId,
      actorId: actor.id,
      action: "campaign.link_expiry_updated",
      entity: "Campaign",
      entityId: updated.id,
      details: { linkExpiresAt: input.linkExpiresAt },
    },
  });

  return { linkExpiresAt: updated.linkExpiresAt ? updated.linkExpiresAt.toISOString() : null };
}

/**
 * Soft-archive a campaign (never hard delete).
 */
export async function archiveOrgCampaign(session: SessionLike | null, campaignId: string) {
  const { actor, prisma, campaign } = await getEditableCampaign(session, campaignId);

  await prisma.campaign.update({
    where: { id: campaign.id },
    data: {
      status: CampaignStatus.ENDED,
      archivedAt: new Date(),
    },
  });

  await prisma.auditLog.create({
    data: {
      orgId: actor.orgId,
      actorId: actor.id,
      action: "campaign.archived",
      entity: "Campaign",
      entityId: campaign.id,
      details: { code: campaign.code, name: campaign.name },
    },
  });

  return { archivedId: campaign.id };
}

export type BookingSlugResolution =
  | {
      status: "active";
      campaign: {
        id: string;
        code: string;
        name: string;
        clientCode: string;
        clientName: string;
        bookingSlug: string;
        colorId: number;
      };
    }
  | {
      status: "expired";
      reason: "rotated" | "expired" | "archived";
      campaignCode: string;
      campaignName: string;
      expiredAt: string | null;
    }
  | { status: "not_found" };

export async function resolveBookingSlug(bookingSlug: string): Promise<BookingSlugResolution> {
  const prisma = getPrisma();
  const now = new Date();

  const live = await prisma.campaign.findUnique({
    where: { bookingSlug },
    include: { client: { select: { code: true, name: true, archivedAt: true } } },
  });

  if (live) {
    if (live.archivedAt || live.client.archivedAt) {
      return {
        status: "expired",
        reason: "archived",
        campaignCode: live.code,
        campaignName: live.name,
        expiredAt: (live.archivedAt ?? live.client.archivedAt)?.toISOString() ?? null,
      };
    }
    if (live.linkExpiresAt && live.linkExpiresAt <= now) {
      return {
        status: "expired",
        reason: "expired",
        campaignCode: live.code,
        campaignName: live.name,
        expiredAt: live.linkExpiresAt.toISOString(),
      };
    }
    return {
      status: "active",
      campaign: {
        id: live.id,
        code: live.code,
        name: live.name,
        clientCode: live.client.code,
        clientName: live.client.name,
        bookingSlug: live.bookingSlug,
        colorId: live.colorId,
      },
    };
  }

  const rotated = await prisma.campaignSlugHistory.findUnique({
    where: { slug: bookingSlug },
    include: { campaign: { select: { code: true, name: true } } },
  });

  if (rotated) {
    return {
      status: "expired",
      reason: "rotated",
      campaignCode: rotated.campaign.code,
      campaignName: rotated.campaign.name,
      expiredAt: rotated.expiredAt.toISOString(),
    };
  }

  return { status: "not_found" };
}
