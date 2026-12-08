import { MeetingLocationType, Prisma } from "@prisma/client";
import { getPrisma } from "@/lib/db";
import {
  AuthError,
  requireRole,
  type SessionActor,
  type SessionLike,
} from "@/features/auth/server/permissions";
import { DEFAULT_WORKING_HOURS } from "@/features/campaigns/server/campaign-service";
import {
  meetingTypeInputSchema,
  publicProfileUpdateSchema,
  type IntakeQuestionItem,
  type MeetingTypeInput,
  type PublicProfileUpdateInput,
} from "../lib/schemas";

const ALLOWED_ROLES = ["ADMIN", "CAMPAIGN_MANAGER", "REP"] as const;

export interface MeetingTypeDTO {
  id: string;
  userId: string;
  name: string;
  slug: string;
  description: string;
  durationMin: number;
  locationType: MeetingLocationType;
  locationDetails: string;
  bufferBefore: number;
  bufferAfter: number;
  minNoticeMin: number;
  maxDaysAhead: number;
  dailyCap: number;
  colorId: number;
  active: boolean;
  intakeQuestions: IntakeQuestionItem[];
  bookingsCount: number;
}

export interface RepMeetingTypesPageData {
  actor: { id: string; role: string; name: string };
  targetUser: {
    id: string;
    name: string;
    email: string;
    title: string | null;
    username: string | null;
    publicBio: string | null;
    publicNoIndex: boolean;
    timezone: string;
    avatarColor: number;
  };
  selectableReps: Array<{
    id: string;
    name: string;
    email: string;
    username: string | null;
    role: string;
  }>;
  meetingTypes: MeetingTypeDTO[];
}

function parseQuestions(raw: unknown): IntakeQuestionItem[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (q): q is IntakeQuestionItem =>
      Boolean(q) &&
      typeof q === "object" &&
      typeof (q as IntakeQuestionItem).id === "string" &&
      typeof (q as IntakeQuestionItem).label === "string",
  );
}

async function resolveTargetUserId(
  actor: SessionActor,
  requestedUserId?: string | null,
): Promise<string> {
  if (!requestedUserId || requestedUserId === actor.id) return actor.id;
  if (actor.role !== "ADMIN") {
    throw new AuthError(403, "Forbidden: you can only manage your own meeting types.");
  }
  const prisma = getPrisma();
  const target = await prisma.user.findFirst({
    where: { id: requestedUserId, orgId: actor.orgId },
    select: { id: true },
  });
  if (!target) {
    throw new Error("Target user not found in your organization.");
  }
  return target.id;
}

export async function listMeetingTypesForRep(
  session: SessionLike | null,
  requestedUserId?: string | null,
): Promise<RepMeetingTypesPageData> {
  const actor = requireRole(session, [...ALLOWED_ROLES]);
  const prisma = getPrisma();
  const targetUserId = await resolveTargetUserId(actor, requestedUserId);

  const [targetUser, meetingTypes, selectableReps] = await Promise.all([
    prisma.user.findFirstOrThrow({
      where: { id: targetUserId, orgId: actor.orgId },
      select: {
        id: true,
        name: true,
        email: true,
        title: true,
        username: true,
        publicBio: true,
        publicNoIndex: true,
        timezone: true,
        avatarColor: true,
      },
    }),
    prisma.meetingType.findMany({
      where: { orgId: actor.orgId, userId: targetUserId },
      orderBy: [{ active: "desc" }, { createdAt: "desc" }],
      include: { _count: { select: { bookings: true } } },
    }),
    actor.role === "ADMIN"
      ? prisma.user.findMany({
          where: {
            orgId: actor.orgId,
            role: { in: ["ADMIN", "CAMPAIGN_MANAGER", "REP"] },
          },
          orderBy: { name: "asc" },
          select: { id: true, name: true, email: true, username: true, role: true },
        })
      : Promise.resolve([]),
  ]);

  return {
    actor: { id: actor.id, role: actor.role, name: actor.name ?? actor.email },
    targetUser: {
      ...targetUser,
      name: targetUser.name ?? targetUser.email,
    },
    selectableReps: selectableReps.map((r) => ({
      ...r,
      name: r.name ?? r.email,
    })),
    meetingTypes: meetingTypes.map((mt) => ({
      id: mt.id,
      userId: mt.userId,
      name: mt.name,
      slug: mt.slug,
      description: mt.description ?? "",
      durationMin: mt.durationMin,
      locationType: mt.locationType,
      locationDetails: mt.locationDetails ?? "",
      bufferBefore: mt.bufferBefore,
      bufferAfter: mt.bufferAfter,
      minNoticeMin: mt.minNoticeMin,
      maxDaysAhead: mt.maxDaysAhead,
      dailyCap: mt.dailyCap,
      colorId: mt.colorId,
      active: mt.active,
      intakeQuestions: parseQuestions(mt.intakeQuestions),
      bookingsCount: mt._count.bookings,
    })),
  };
}

export async function updateRepPublicProfile(
  session: SessionLike | null,
  rawInput: PublicProfileUpdateInput,
  requestedUserId?: string | null,
) {
  const actor = requireRole(session, [...ALLOWED_ROLES]);
  const targetUserId = await resolveTargetUserId(actor, requestedUserId);
  const input = publicProfileUpdateSchema.parse(rawInput);
  const prisma = getPrisma();

  try {
    const updated = await prisma.user.update({
      where: { id: targetUserId },
      data: {
        username: input.username,
        publicBio: input.publicBio || null,
        publicNoIndex: input.publicNoIndex,
      },
      select: {
        id: true,
        username: true,
        publicBio: true,
        publicNoIndex: true,
      },
    });

    await prisma.auditLog.create({
      data: {
        orgId: actor.orgId,
        actorId: actor.id,
        action: "user.public_profile_updated",
        entity: "User",
        entityId: targetUserId,
        details: {
          username: updated.username,
          publicNoIndex: updated.publicNoIndex,
        },
      },
    });

    return updated;
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      throw new Error(`Username "${input.username}" is already taken. Choose another slug.`);
    }
    throw err;
  }
}

export async function createMeetingType(
  session: SessionLike | null,
  rawInput: MeetingTypeInput,
  requestedUserId?: string | null,
) {
  const actor = requireRole(session, [...ALLOWED_ROLES]);
  const targetUserId = await resolveTargetUserId(actor, requestedUserId);
  const input = meetingTypeInputSchema.parse(rawInput);
  const prisma = getPrisma();

  try {
    const created = await prisma.meetingType.create({
      data: {
        orgId: actor.orgId,
        userId: targetUserId,
        name: input.name,
        slug: input.slug,
        description: input.description || null,
        durationMin: input.durationMin,
        locationType: input.locationType,
        locationDetails: input.locationDetails || null,
        bufferBefore: input.bufferBefore,
        bufferAfter: input.bufferAfter,
        minNoticeMin: input.minNoticeMin,
        maxDaysAhead: input.maxDaysAhead,
        dailyCap: input.dailyCap,
        colorId: input.colorId,
        active: input.active,
        workingHours: DEFAULT_WORKING_HOURS,
        intakeQuestions: input.intakeQuestions,
      },
    });

    await prisma.auditLog.create({
      data: {
        orgId: actor.orgId,
        actorId: actor.id,
        action: "meeting_type.created",
        entity: "MeetingType",
        entityId: created.id,
        details: { name: created.name, slug: created.slug, durationMin: created.durationMin },
      },
    });

    return created;
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      throw new Error(`A meeting type with slug "${input.slug}" already exists for this rep.`);
    }
    throw err;
  }
}

export async function updateMeetingType(
  session: SessionLike | null,
  meetingTypeId: string,
  rawInput: Partial<MeetingTypeInput>,
) {
  const actor = requireRole(session, [...ALLOWED_ROLES]);
  const prisma = getPrisma();

  const existing = await prisma.meetingType.findFirst({
    where: { id: meetingTypeId, orgId: actor.orgId },
  });
  if (!existing) {
    throw new Error("Meeting type not found.");
  }
  if (existing.userId !== actor.id && actor.role !== "ADMIN") {
    throw new AuthError(403, "Forbidden: you can only edit your own meeting types.");
  }

  const merged = meetingTypeInputSchema.parse({
    name: rawInput.name ?? existing.name,
    slug: rawInput.slug ?? existing.slug,
    description: rawInput.description ?? existing.description ?? "",
    durationMin: rawInput.durationMin ?? existing.durationMin,
    locationType: rawInput.locationType ?? existing.locationType,
    locationDetails: rawInput.locationDetails ?? existing.locationDetails ?? "",
    bufferBefore: rawInput.bufferBefore ?? existing.bufferBefore,
    bufferAfter: rawInput.bufferAfter ?? existing.bufferAfter,
    minNoticeMin: rawInput.minNoticeMin ?? existing.minNoticeMin,
    maxDaysAhead: rawInput.maxDaysAhead ?? existing.maxDaysAhead,
    dailyCap: rawInput.dailyCap ?? existing.dailyCap,
    colorId: rawInput.colorId ?? existing.colorId,
    active: rawInput.active ?? existing.active,
    intakeQuestions: rawInput.intakeQuestions ?? parseQuestions(existing.intakeQuestions),
  });

  try {
    const updated = await prisma.meetingType.update({
      where: { id: existing.id },
      data: {
        name: merged.name,
        slug: merged.slug,
        description: merged.description || null,
        durationMin: merged.durationMin,
        locationType: merged.locationType,
        locationDetails: merged.locationDetails || null,
        bufferBefore: merged.bufferBefore,
        bufferAfter: merged.bufferAfter,
        minNoticeMin: merged.minNoticeMin,
        maxDaysAhead: merged.maxDaysAhead,
        dailyCap: merged.dailyCap,
        colorId: merged.colorId,
        active: merged.active,
        intakeQuestions: merged.intakeQuestions,
      },
    });

    await prisma.auditLog.create({
      data: {
        orgId: actor.orgId,
        actorId: actor.id,
        action: "meeting_type.updated",
        entity: "MeetingType",
        entityId: updated.id,
        details: { slug: updated.slug, active: updated.active },
      },
    });

    return updated;
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      throw new Error(`Slug "${merged.slug}" is already used by another meeting type.`);
    }
    throw err;
  }
}

export async function deleteOrDeactivateMeetingType(
  session: SessionLike | null,
  meetingTypeId: string,
) {
  const actor = requireRole(session, [...ALLOWED_ROLES]);
  const prisma = getPrisma();

  const existing = await prisma.meetingType.findFirst({
    where: { id: meetingTypeId, orgId: actor.orgId },
    include: { _count: { select: { bookings: true } } },
  });
  if (!existing) {
    throw new Error("Meeting type not found.");
  }
  if (existing.userId !== actor.id && actor.role !== "ADMIN") {
    throw new AuthError(403, "Forbidden: you can only remove your own meeting types.");
  }

  // Never hard-delete a meeting type that already has bookings
  if (existing._count.bookings > 0) {
    await prisma.meetingType.update({
      where: { id: existing.id },
      data: { active: false },
    });
    await prisma.auditLog.create({
      data: {
        orgId: actor.orgId,
        actorId: actor.id,
        action: "meeting_type.deactivated",
        entity: "MeetingType",
        entityId: existing.id,
        details: { slug: existing.slug, bookingsCount: existing._count.bookings },
      },
    });
    return { action: "deactivated" as const };
  }

  await prisma.meetingType.delete({ where: { id: existing.id } });
  await prisma.auditLog.create({
    data: {
      orgId: actor.orgId,
      actorId: actor.id,
      action: "meeting_type.deleted",
      entity: "MeetingType",
      entityId: existing.id,
      details: { slug: existing.slug },
    },
  });
  return { action: "deleted" as const };
}
