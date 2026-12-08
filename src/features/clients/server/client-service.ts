import { CampaignStatus, ClientStatus } from "@prisma/client";
import { getPrisma } from "@/lib/db";
import {
  AuthError,
  CLIENT_WRITE_ROLES,
  assertOrgScope,
  requireRole,
  type SessionActor,
  type SessionLike,
} from "@/features/auth/server/permissions";
import { generateNextClientCode } from "@/features/clients/lib/codes";
import {
  createClientSchema,
  createContactSchema,
  updateClientSchema,
  type CreateClientInput,
  type CreateContactInput,
  type UpdateClientInput,
} from "@/features/clients/lib/schemas";
import {
  isPrismaUniqueConstraintError,
  withUniqueRetry,
} from "@/features/clients/server/tx-retry";

/**
 * Explicit RBAC check for editing a Client or its Campaigns:
 * - ADMIN can manage any client in their org.
 * - CAMPAIGN_MANAGER can ONLY manage clients explicitly assigned via `client.managerId`
 *   (never `leadOwnerId`).
 */
export function assertCanEditClient(
  actor: SessionActor,
  client: { orgId: string; managerId: string | null },
): void {
  assertOrgScope(actor, client.orgId);
  if (actor.role === "ADMIN") return;
  if (actor.role === "CAMPAIGN_MANAGER" && client.managerId === actor.id) return;
  throw new AuthError(
    403,
    "Forbidden: only Admins or the assigned Campaign Manager (managerId) may edit this client.",
  );
}

export async function listOrgClients(session: SessionLike | null, includeArchived = false) {
  const actor = requireRole(session, [
    "ADMIN",
    "CAMPAIGN_MANAGER",
    "REP",
    "AGENT",
    "CLIENT_VIEWER",
  ]);
  const prisma = getPrisma();

  const [clients, orgUsers] = await Promise.all([
    prisma.client.findMany({
      where: {
        orgId: actor.orgId,
        ...(includeArchived ? {} : { archivedAt: null }),
      },
      include: {
        manager: { select: { id: true, name: true, email: true, avatarColor: true } },
        leadOwner: { select: { id: true, name: true, email: true, avatarColor: true } },
        _count: {
          select: {
            campaigns: { where: { archivedAt: null } },
            contacts: true,
          },
        },
      },
      orderBy: [{ archivedAt: "asc" }, { code: "asc" }],
    }),
    prisma.user.findMany({
      where: { orgId: actor.orgId },
      select: { id: true, name: true, email: true, role: true, avatarColor: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return {
    actor,
    clients: clients.map((c) => ({
      id: c.id,
      code: c.code,
      name: c.name,
      industry: c.industry ?? "",
      status: c.status,
      notes: c.notes ?? "",
      archivedAt: c.archivedAt ? c.archivedAt.toISOString() : null,
      managerId: c.managerId,
      managerName: c.manager?.name ?? null,
      leadOwnerId: c.leadOwnerId,
      leadOwnerName: c.leadOwner?.name ?? null,
      activeCampaigns: c._count.campaigns,
      contactsCount: c._count.contacts,
      canEdit:
        actor.role === "ADMIN" ||
        (actor.role === "CAMPAIGN_MANAGER" && c.managerId === actor.id),
    })),
    managers: orgUsers.filter((u) => u.role === "ADMIN" || u.role === "CAMPAIGN_MANAGER"),
    reps: orgUsers.filter((u) => u.role === "REP" || u.role === "ADMIN"),
  };
}

export async function getClientDetail(session: SessionLike | null, clientId: string) {
  const actor = requireRole(session, [
    "ADMIN",
    "CAMPAIGN_MANAGER",
    "REP",
    "AGENT",
    "CLIENT_VIEWER",
  ]);
  const prisma = getPrisma();

  const [client, orgUsers, auditLogs] = await Promise.all([
    prisma.client.findFirst({
      where: { id: clientId, orgId: actor.orgId },
      include: {
        manager: { select: { id: true, name: true, email: true, avatarColor: true } },
        leadOwner: { select: { id: true, name: true, email: true, avatarColor: true } },
        contacts: { orderBy: { createdAt: "desc" } },
        campaigns: {
          include: {
            rules: true,
            members: {
              include: {
                user: { select: { id: true, name: true, avatarColor: true } },
              },
            },
          },
          orderBy: [{ archivedAt: "asc" }, { code: "asc" }],
        },
      },
    }),
    prisma.user.findMany({
      where: { orgId: actor.orgId },
      select: { id: true, name: true, email: true, role: true, avatarColor: true },
      orderBy: { name: "asc" },
    }),
    prisma.auditLog.findMany({
      where: { orgId: actor.orgId, entityId: clientId },
      orderBy: { createdAt: "desc" },
      take: 15,
    }),
  ]);

  if (!client) return null;

  return {
    actor,
    canEdit:
      actor.role === "ADMIN" ||
      (actor.role === "CAMPAIGN_MANAGER" && client.managerId === actor.id),
    client: {
      id: client.id,
      code: client.code,
      name: client.name,
      industry: client.industry ?? "",
      status: client.status,
      notes: client.notes ?? "",
      logoUrl: client.logoUrl ?? "",
      portalTitle: client.portalTitle ?? "",
      brandColorId: client.brandColorId,
      archivedAt: client.archivedAt ? client.archivedAt.toISOString() : null,
      managerId: client.managerId,
      manager: client.manager,
      leadOwnerId: client.leadOwnerId,
      leadOwner: client.leadOwner,
      contacts: client.contacts.map((ct) => ({
        id: ct.id,
        name: ct.name,
        email: ct.email,
        phone: ct.phone ?? "",
        company: ct.company ?? "",
        title: ct.title ?? "",
      })),
      campaigns: client.campaigns.map((cp) => ({
        id: cp.id,
        code: cp.code,
        name: cp.name,
        type: cp.type,
        status: cp.status,
        colorId: cp.colorId,
        bookingSlug: cp.bookingSlug,
        archivedAt: cp.archivedAt ? cp.archivedAt.toISOString() : null,
        durationMin: cp.rules?.durationMin ?? 30,
        timezone: cp.rules?.timezone ?? "Asia/Kolkata",
        reps: cp.members
          .filter((m) => m.memberRole === "REP")
          .map((m) => ({
            id: m.user.id,
            name: m.user.name ?? "Rep",
            avatarColor: m.user.avatarColor,
          })),
      })),
    },
    managers: orgUsers.filter((u) => u.role === "ADMIN" || u.role === "CAMPAIGN_MANAGER"),
    reps: orgUsers.filter((u) => u.role === "REP" || u.role === "ADMIN"),
    auditLogs: auditLogs.map((l) => ({
      id: l.id,
      action: l.action,
      details: (l.details as Record<string, unknown> | null) ?? {},
      createdAt: l.createdAt.toISOString(),
    })),
  };
}

export async function createOrgClient(
  session: SessionLike | null,
  rawInput: CreateClientInput,
) {
  const actor = requireRole(session, CLIENT_WRITE_ROLES);
  const input = createClientSchema.parse(rawInput);
  const prisma = getPrisma();

  // If a Campaign Manager creates a client, auto-assign themselves as managerId unless Admin specifies one.
  const effectiveManagerId =
    actor.role === "CAMPAIGN_MANAGER" ? actor.id : (input.managerId ?? null);

  try {
    return await withUniqueRetry(async () => {
      return prisma.$transaction(async (tx) => {
        let code = input.code;
        if (!code) {
          const existing = await tx.client.findMany({
            where: { orgId: actor.orgId },
            select: { code: true },
          });
          code = generateNextClientCode(existing.map((e) => e.code));
        }

        const created = await tx.client.create({
          data: {
            orgId: actor.orgId,
            code,
            name: input.name,
            industry: input.industry || null,
            status: input.status as ClientStatus,
            notes: input.notes || null,
            managerId: effectiveManagerId,
            leadOwnerId: input.leadOwnerId ?? null,
          },
        });

        await tx.auditLog.create({
          data: {
            orgId: actor.orgId,
            actorId: actor.id,
            action: "client.created",
            entity: "Client",
            entityId: created.id,
            details: { code: created.code, name: created.name, managerId: created.managerId },
          },
        });

        return created;
      });
    }, input.code ? 1 : 5);
  } catch (err) {
    if (isPrismaUniqueConstraintError(err) && input.code) {
      throw new Error(`Client code ${input.code} is already in use in this organization.`);
    }
    throw err;
  }
}

export async function updateOrgClient(
  session: SessionLike | null,
  rawInput: UpdateClientInput,
) {
  const actor = requireRole(session, CLIENT_WRITE_ROLES);
  const input = updateClientSchema.parse(rawInput);
  const prisma = getPrisma();

  const existing = await prisma.client.findUnique({ where: { id: input.clientId } });
  if (!existing) throw new Error("Client not found.");
  assertCanEditClient(actor, existing);

  const updated = await prisma.client.update({
    where: { id: existing.id },
    data: {
      name: input.name,
      industry: input.industry || null,
      status: input.status as ClientStatus,
      notes: input.notes || null,
      ...(actor.role === "ADMIN" ? { managerId: input.managerId ?? null } : {}),
      leadOwnerId: input.leadOwnerId ?? null,
    },
  });

  await prisma.auditLog.create({
    data: {
      orgId: actor.orgId,
      actorId: actor.id,
      action: "client.updated",
      entity: "Client",
      entityId: updated.id,
      details: { code: updated.code, name: updated.name, status: updated.status },
    },
  });

  return updated;
}

/**
 * Soft-archive a client (and its active campaigns). Never hard-delete clients or campaigns.
 */
export async function archiveOrgClient(session: SessionLike | null, clientId: string) {
  const actor = requireRole(session, CLIENT_WRITE_ROLES);
  const prisma = getPrisma();

  const existing = await prisma.client.findUnique({ where: { id: clientId } });
  if (!existing) throw new Error("Client not found.");
  assertCanEditClient(actor, existing);

  const now = new Date();
  await prisma.$transaction(async (tx) => {
    await tx.client.update({
      where: { id: existing.id },
      data: { status: ClientStatus.ARCHIVED, archivedAt: now },
    });

    await tx.campaign.updateMany({
      where: { orgId: actor.orgId, clientId: existing.id, archivedAt: null },
      data: { status: CampaignStatus.ENDED, archivedAt: now },
    });

    await tx.auditLog.create({
      data: {
        orgId: actor.orgId,
        actorId: actor.id,
        action: "client.archived",
        entity: "Client",
        entityId: existing.id,
        details: { code: existing.code, name: existing.name },
      },
    });
  });

  return { archivedId: existing.id };
}

export async function restoreOrgClient(session: SessionLike | null, clientId: string) {
  const actor = requireRole(session, CLIENT_WRITE_ROLES);
  const prisma = getPrisma();

  const existing = await prisma.client.findUnique({ where: { id: clientId } });
  if (!existing) throw new Error("Client not found.");
  assertCanEditClient(actor, existing);

  await prisma.client.update({
    where: { id: existing.id },
    data: { status: ClientStatus.ACTIVE, archivedAt: null },
  });

  await prisma.auditLog.create({
    data: {
      orgId: actor.orgId,
      actorId: actor.id,
      action: "client.restored",
      entity: "Client",
      entityId: existing.id,
      details: { code: existing.code },
    },
  });

  return { restoredId: existing.id };
}

export async function createClientContact(
  session: SessionLike | null,
  rawInput: CreateContactInput,
) {
  const actor = requireRole(session, CLIENT_WRITE_ROLES);
  const input = createContactSchema.parse(rawInput);
  const prisma = getPrisma();

  const client = await prisma.client.findUnique({ where: { id: input.clientId } });
  if (!client) throw new Error("Client not found.");
  assertCanEditClient(actor, client);

  const contact = await prisma.contact.create({
    data: {
      orgId: actor.orgId,
      clientId: client.id,
      name: input.name,
      email: input.email,
      phone: input.phone || null,
      company: input.company || client.name,
      title: input.title || null,
    },
  });

  await prisma.auditLog.create({
    data: {
      orgId: actor.orgId,
      actorId: actor.id,
      action: "contact.created",
      entity: "Client",
      entityId: client.id,
      details: { contactId: contact.id, email: contact.email },
    },
  });

  return contact;
}

export async function deleteClientContact(session: SessionLike | null, contactId: string) {
  const actor = requireRole(session, CLIENT_WRITE_ROLES);
  const prisma = getPrisma();

  const contact = await prisma.contact.findUnique({
    where: { id: contactId },
    include: { client: true },
  });
  if (!contact) throw new Error("Contact not found.");
  assertOrgScope(actor, contact.orgId);
  if (contact.client) {
    assertCanEditClient(actor, contact.client);
  }

  await prisma.contact.delete({ where: { id: contact.id } });
  return { deletedId: contact.id };
}
