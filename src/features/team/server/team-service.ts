import { Role, UserStatus } from "@prisma/client";
import { getPrisma } from "@/lib/db";
import {
  AuthError,
  SETTINGS_ALLOWED_ROLES,
  assertOrgScope,
  requireRole,
  type SessionLike,
} from "@/features/auth/server/permissions";
import {
  inviteUserSchema,
  removeUserSchema,
  updateUserRoleSchema,
  type InviteUserInput,
  type RemoveUserInput,
  type UpdateUserRoleInput,
} from "@/features/team/lib/schemas";
import type { AuditLogEntry, TeamUserRecord } from "@/features/team/lib/types";
import type { AppRole } from "@/features/auth/lib/roles";
import type { CampaignColorId } from "@/lib/tokens";

function toColorId(n: number): CampaignColorId {
  const clamped = ((Math.abs(n) - 1) % 12) + 1;
  return clamped as CampaignColorId;
}

export async function listOrgTeam(session: SessionLike | null): Promise<{
  users: TeamUserRecord[];
  auditLogs: AuditLogEntry[];
}> {
  const actor = requireRole(session, SETTINGS_ALLOWED_ROLES);
  const prisma = getPrisma();

  const [rows, logs] = await Promise.all([
    prisma.user.findMany({
      where: { orgId: actor.orgId },
      orderBy: { createdAt: "asc" },
    }),
    prisma.auditLog.findMany({
      where: { orgId: actor.orgId },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
  ]);

  return {
    users: rows.map((u) => ({
      id: u.id,
      orgId: u.orgId ?? actor.orgId,
      email: u.email,
      name: u.name ?? u.email.split("@")[0]!,
      title: u.title ?? u.role,
      role: u.role as AppRole,
      status: u.status,
      timezone: u.timezone,
      avatarColor: toColorId(u.avatarColor),
      createdAt: u.createdAt.toISOString(),
    })),
    auditLogs: logs.map((l) => ({
      id: l.id,
      orgId: l.orgId,
      actorId: l.actorId,
      action: l.action,
      entity: l.entity,
      entityId: l.entityId,
      details: (l.details as Record<string, unknown> | null) ?? {},
      createdAt: l.createdAt.toISOString(),
    })),
  };
}

export async function inviteOrgUser(
  session: SessionLike | null,
  rawInput: InviteUserInput,
): Promise<TeamUserRecord> {
  const actor = requireRole(session, SETTINGS_ALLOWED_ROLES);
  const input = inviteUserSchema.parse(rawInput);
  const prisma = getPrisma();

  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) {
    throw new Error("A user with this email address already exists.");
  }

  const created = await prisma.user.create({
    data: {
      orgId: actor.orgId,
      email: input.email,
      name: input.name,
      role: input.role as Role,
      status: UserStatus.INVITED,
      invitedAt: new Date(),
      avatarColor: (Math.floor(Math.random() * 12) % 12) + 1,
    },
  });

  await prisma.auditLog.create({
    data: {
      orgId: actor.orgId,
      actorId: actor.id,
      action: "user.invited",
      entity: "User",
      entityId: created.id,
      details: { email: created.email, role: created.role },
    },
  });

  return {
    id: created.id,
    orgId: actor.orgId,
    email: created.email,
    name: created.name ?? input.name,
    title: "Invited Member",
    role: created.role as AppRole,
    status: created.status,
    timezone: created.timezone,
    avatarColor: toColorId(created.avatarColor),
    createdAt: created.createdAt.toISOString(),
  };
}

export async function changeOrgUserRole(
  session: SessionLike | null,
  rawInput: UpdateUserRoleInput,
): Promise<TeamUserRecord> {
  const actor = requireRole(session, SETTINGS_ALLOWED_ROLES);
  const input = updateUserRoleSchema.parse(rawInput);
  const prisma = getPrisma();

  const target = await prisma.user.findUnique({ where: { id: input.userId } });
  if (!target || !target.orgId) {
    throw new Error("User not found.");
  }
  assertOrgScope(actor, target.orgId);

  if (target.role === Role.ADMIN && input.role !== "ADMIN") {
    const adminCount = await prisma.user.count({
      where: { orgId: actor.orgId, role: Role.ADMIN },
    });
    if (adminCount <= 1) {
      throw new Error("Cannot demote the last remaining Admin in this organization.");
    }
  }

  const updated = await prisma.user.update({
    where: { id: target.id },
    data: { role: input.role as Role },
  });

  await prisma.auditLog.create({
    data: {
      orgId: actor.orgId,
      actorId: actor.id,
      action: "user.role_updated",
      entity: "User",
      entityId: updated.id,
      details: { from: target.role, to: updated.role, email: updated.email },
    },
  });

  return {
    id: updated.id,
    orgId: actor.orgId,
    email: updated.email,
    name: updated.name ?? updated.email,
    title: updated.title ?? updated.role,
    role: updated.role as AppRole,
    status: updated.status,
    timezone: updated.timezone,
    avatarColor: toColorId(updated.avatarColor),
    createdAt: updated.createdAt.toISOString(),
  };
}

export async function removeOrgUser(
  session: SessionLike | null,
  rawInput: RemoveUserInput,
): Promise<{ removedId: string }> {
  const actor = requireRole(session, SETTINGS_ALLOWED_ROLES);
  const input = removeUserSchema.parse(rawInput);
  const prisma = getPrisma();

  if (input.userId === actor.id) {
    throw new Error("You cannot remove your own account while signed in.");
  }

  const target = await prisma.user.findUnique({ where: { id: input.userId } });
  if (!target || !target.orgId) throw new Error("User not found.");
  assertOrgScope(actor, target.orgId);

  if (target.role === Role.ADMIN) {
    const adminCount = await prisma.user.count({
      where: { orgId: actor.orgId, role: Role.ADMIN },
    });
    if (adminCount <= 1) {
      throw new Error("Cannot remove the last remaining Admin in this organization.");
    }
  }

  await prisma.user.delete({ where: { id: target.id } });
  await prisma.auditLog.create({
    data: {
      orgId: actor.orgId,
      actorId: actor.id,
      action: "user.removed",
      entity: "User",
      entityId: target.id,
      details: { email: target.email, role: target.role },
    },
  });
  return { removedId: target.id };
}

export function formatActionError(err: unknown): { error: string; status: number } {
  if (err instanceof AuthError) {
    return { error: err.message, status: err.status };
  }
  if (err instanceof Error) {
    return { error: err.message, status: 400 };
  }
  return { error: "Unexpected error", status: 500 };
}
