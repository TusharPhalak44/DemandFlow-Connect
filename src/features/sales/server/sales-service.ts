import { DealStage } from "@prisma/client";
import { z } from "zod";
import { getPrisma } from "@/lib/db";
import {
  AuthError,
  requireRole,
  type SessionLike,
} from "@/features/auth/server/permissions";
import type { AppRole } from "@/features/auth/lib/roles";

export const SALES_PORTAL_ROLES: readonly AppRole[] = [
  "ADMIN",
  "CAMPAIGN_MANAGER",
  "REP",
  "AGENT",
];

export const DEAL_STAGES: readonly DealStage[] = [
  "LEAD",
  "QUALIFIED",
  "MEETING_BOOKED",
  "PROPOSAL",
  "CLOSED_WON",
  "CLOSED_LOST",
];

export class SalesServiceError extends Error {
  public readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = "SalesServiceError";
  }
}

const CreateDealSchema = z.object({
  title: z.string().min(2).max(160),
  contactId: z.string().uuid(),
  clientId: z.string().uuid().nullable().optional(),
  bookingId: z.string().uuid().nullable().optional(),
  ownerUserId: z.string().uuid().optional(),
  stage: z
    .enum([
      "LEAD",
      "QUALIFIED",
      "MEETING_BOOKED",
      "PROPOSAL",
      "CLOSED_WON",
      "CLOSED_LOST",
    ])
    .default("LEAD"),
  valueUsd: z.number().int().min(0).max(50_000_000).default(0),
  nextStepTitle: z.string().max(240).nullable().optional(),
  nextStepDueAt: z.string().nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
});

const UpdateDealSchema = z.object({
  title: z.string().min(2).max(160).optional(),
  stage: z
    .enum([
      "LEAD",
      "QUALIFIED",
      "MEETING_BOOKED",
      "PROPOSAL",
      "CLOSED_WON",
      "CLOSED_LOST",
    ])
    .optional(),
  valueUsd: z.number().int().min(0).max(50_000_000).optional(),
  ownerUserId: z.string().uuid().optional(),
  bookingId: z.string().uuid().nullable().optional(),
  nextStepTitle: z.string().max(240).nullable().optional(),
  nextStepDueAt: z.string().nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
});

const UpdateContactNextStepSchema = z.object({
  leadOwnerId: z.string().uuid().nullable().optional(),
  nextStepTitle: z.string().max(240).nullable().optional(),
  nextStepDueAt: z.string().nullable().optional(),
});

function parseOptionalDate(raw: string | null | undefined): Date | null {
  if (!raw || !raw.trim()) return null;
  const iso = raw.length === 10 ? `${raw}T12:00:00.000Z` : raw;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
}

export async function getSalesPipelineData(session: SessionLike | null) {
  const actor = requireRole(session, SALES_PORTAL_ROLES);
  const prisma = getPrisma();

  const [deals, contacts, clients, owners, recentBookings] = await Promise.all([
    prisma.deal.findMany({
      where: {
        orgId: actor.orgId,
        ...(actor.role === "CAMPAIGN_MANAGER"
          ? {
              OR: [
                { ownerUserId: actor.id },
                { client: { managerId: actor.id } },
              ],
            }
          : {}),
      },
      include: {
        contact: {
          select: { id: true, name: true, email: true, company: true },
        },
        client: { select: { id: true, code: true, name: true } },
        owner: {
          select: { id: true, name: true, email: true, avatarColor: true },
        },
        booking: {
          select: {
            id: true,
            startAt: true,
            status: true,
            campaign: { select: { code: true, colorId: true } },
          },
        },
      },
      orderBy: [{ updatedAt: "desc" }],
    }),
    prisma.contact.findMany({
      where: { orgId: actor.orgId },
      select: {
        id: true,
        name: true,
        email: true,
        company: true,
        clientId: true,
      },
      orderBy: { name: "asc" },
      take: 150,
    }),
    prisma.client.findMany({
      where: {
        orgId: actor.orgId,
        archivedAt: null,
        ...(actor.role === "CAMPAIGN_MANAGER" ? { managerId: actor.id } : {}),
      },
      select: { id: true, code: true, name: true },
      orderBy: { code: "asc" },
    }),
    prisma.user.findMany({
      where: {
        orgId: actor.orgId,
        status: "ACTIVE",
        role: { in: ["ADMIN", "CAMPAIGN_MANAGER", "REP", "AGENT"] },
      },
      select: { id: true, name: true, email: true, avatarColor: true, role: true },
      orderBy: { name: "asc" },
    }),
    prisma.booking.findMany({
      where: { orgId: actor.orgId },
      select: {
        id: true,
        startAt: true,
        status: true,
        contact: { select: { id: true, name: true } },
        campaign: { select: { code: true } },
      },
      orderBy: { startAt: "desc" },
      take: 60,
    }),
  ]);

  return {
    actor: {
      id: actor.id,
      role: actor.role,
    },
    deals: deals.map((d) => ({
      id: d.id,
      title: d.title,
      stage: d.stage,
      valueUsd: d.valueUsd,
      nextStepTitle: d.nextStepTitle,
      nextStepDueAt: d.nextStepDueAt ? d.nextStepDueAt.toISOString().slice(0, 10) : null,
      notes: d.notes,
      updatedAt: d.updatedAt.toISOString(),
      contact: d.contact,
      client: d.client,
      owner: {
        id: d.owner.id,
        name: d.owner.name ?? d.owner.email,
        avatarColor: d.owner.avatarColor,
      },
      booking: d.booking
        ? {
            id: d.booking.id,
            startAt: d.booking.startAt.toISOString(),
            status: d.booking.status,
            campaignCode: d.booking.campaign?.code ?? null,
            colorId: d.booking.campaign?.colorId ?? 1,
          }
        : null,
    })),
    contacts,
    clients,
    owners: owners.map((u) => ({
      id: u.id,
      name: u.name ?? u.email,
      email: u.email,
      avatarColor: u.avatarColor,
      role: u.role,
    })),
    recentBookings: recentBookings.map((b) => ({
      id: b.id,
      label: `${b.campaign?.code ?? "Direct"} · ${b.contact.name} (${b.startAt.toISOString().slice(0, 10)})`,
      contactId: b.contact.id,
    })),
  };
}

export async function createDealForActor(
  session: SessionLike | null,
  rawBody: unknown,
) {
  const actor = requireRole(session, SALES_PORTAL_ROLES);
  const parsed = CreateDealSchema.parse(rawBody);
  const prisma = getPrisma();

  const contact = await prisma.contact.findFirst({
    where: { id: parsed.contactId, orgId: actor.orgId },
  });
  if (!contact) {
    throw new SalesServiceError(404, "Contact not found in workspace.");
  }

  const ownerUserId = parsed.ownerUserId ?? actor.id;
  const owner = await prisma.user.findFirst({
    where: { id: ownerUserId, orgId: actor.orgId },
    select: { id: true },
  });
  if (!owner) {
    throw new SalesServiceError(400, "Selected deal owner is not in workspace.");
  }

  if (parsed.bookingId) {
    const booking = await prisma.booking.findFirst({
      where: { id: parsed.bookingId, orgId: actor.orgId },
      select: { id: true },
    });
    if (!booking) {
      throw new SalesServiceError(404, "Linked booking not found.");
    }
  }

  const deal = await prisma.deal.create({
    data: {
      orgId: actor.orgId,
      contactId: contact.id,
      clientId: parsed.clientId ?? contact.clientId ?? null,
      bookingId: parsed.bookingId ?? null,
      ownerUserId,
      title: parsed.title.trim(),
      stage: parsed.stage as DealStage,
      valueUsd: parsed.valueUsd,
      nextStepTitle: parsed.nextStepTitle?.trim() || null,
      nextStepDueAt: parseOptionalDate(parsed.nextStepDueAt),
      notes: parsed.notes?.trim() || null,
    },
  });

  await prisma.auditLog.create({
    data: {
      orgId: actor.orgId,
      actorId: actor.id,
      action: "deal.created",
      entity: "Deal",
      entityId: deal.id,
      details: {
        title: deal.title,
        stage: deal.stage,
        valueUsd: deal.valueUsd,
        contactId: contact.id,
      },
    },
  });

  return deal;
}

export async function updateDealForActor(
  session: SessionLike | null,
  dealId: string,
  rawBody: unknown,
) {
  const actor = requireRole(session, SALES_PORTAL_ROLES);
  const parsed = UpdateDealSchema.parse(rawBody);
  const prisma = getPrisma();

  const existing = await prisma.deal.findFirst({
    where: { id: dealId, orgId: actor.orgId },
  });
  if (!existing) {
    throw new SalesServiceError(404, "Deal not found.");
  }

  if (parsed.ownerUserId) {
    const owner = await prisma.user.findFirst({
      where: { id: parsed.ownerUserId, orgId: actor.orgId },
      select: { id: true },
    });
    if (!owner) {
      throw new SalesServiceError(400, "Owner not found in organization.");
    }
  }

  const updated = await prisma.deal.update({
    where: { id: existing.id },
    data: {
      ...(parsed.title !== undefined ? { title: parsed.title.trim() } : {}),
      ...(parsed.stage !== undefined ? { stage: parsed.stage as DealStage } : {}),
      ...(parsed.valueUsd !== undefined ? { valueUsd: parsed.valueUsd } : {}),
      ...(parsed.ownerUserId !== undefined
        ? { ownerUserId: parsed.ownerUserId }
        : {}),
      ...(parsed.bookingId !== undefined ? { bookingId: parsed.bookingId } : {}),
      ...(parsed.nextStepTitle !== undefined
        ? { nextStepTitle: parsed.nextStepTitle?.trim() || null }
        : {}),
      ...(parsed.nextStepDueAt !== undefined
        ? { nextStepDueAt: parseOptionalDate(parsed.nextStepDueAt) }
        : {}),
      ...(parsed.notes !== undefined
        ? { notes: parsed.notes?.trim() || null }
        : {}),
    },
  });

  await prisma.auditLog.create({
    data: {
      orgId: actor.orgId,
      actorId: actor.id,
      action:
        parsed.stage && parsed.stage !== existing.stage
          ? "deal.stage_changed"
          : "deal.updated",
      entity: "Deal",
      entityId: updated.id,
      details: {
        title: updated.title,
        fromStage: existing.stage,
        toStage: updated.stage,
        contactId: updated.contactId,
      },
    },
  });

  return updated;
}

export async function deleteDealForActor(
  session: SessionLike | null,
  dealId: string,
) {
  const actor = requireRole(session, SALES_PORTAL_ROLES);
  const prisma = getPrisma();
  const existing = await prisma.deal.findFirst({
    where: { id: dealId, orgId: actor.orgId },
  });
  if (!existing) {
    throw new SalesServiceError(404, "Deal not found.");
  }
  if (
    actor.role !== "ADMIN" &&
    actor.role !== "CAMPAIGN_MANAGER" &&
    existing.ownerUserId !== actor.id
  ) {
    throw new AuthError(403, "Only Admins, Managers, or the deal owner can delete deals.");
  }
  await prisma.deal.delete({ where: { id: existing.id } });
  return { deleted: true };
}

export interface TimelineEventItem {
  id: string;
  kind: "booking" | "mom" | "action_item" | "email" | "deal";
  timestamp: string;
  title: string;
  subtitle: string;
  status?: string;
  bookingId?: string;
}

export async function getContactTimelineForActor(
  session: SessionLike | null,
  contactId: string,
) {
  const actor = requireRole(session, SALES_PORTAL_ROLES);
  const prisma = getPrisma();

  const contact = await prisma.contact.findFirst({
    where: { id: contactId, orgId: actor.orgId },
    include: {
      client: { select: { id: true, code: true, name: true } },
      leadOwner: {
        select: { id: true, name: true, email: true, avatarColor: true },
      },
    },
  });

  if (!contact) {
    throw new SalesServiceError(404, "Contact not found.");
  }

  // Include company-wide contacts if contact has a company name
  const companyContacts = contact.company
    ? await prisma.contact.findMany({
        where: {
          orgId: actor.orgId,
          company: { equals: contact.company, mode: "insensitive" },
        },
        select: { id: true, name: true, email: true, title: true },
      })
    : [
        {
          id: contact.id,
          name: contact.name,
          email: contact.email,
          title: contact.title,
        },
      ];

  const contactIds = companyContacts.map((c) => c.id);

  const [bookings, deals, owners] = await Promise.all([
    prisma.booking.findMany({
      where: { orgId: actor.orgId, contactId: { in: contactIds } },
      include: {
        contact: { select: { name: true } },
        host: { select: { name: true, email: true } },
        campaign: { select: { code: true, name: true } },
        meetingType: { select: { name: true } },
        mom: true,
        actionItems: true,
        reminders: { where: { status: "SENT" } },
      },
      orderBy: { startAt: "desc" },
    }),
    prisma.deal.findMany({
      where: { orgId: actor.orgId, contactId: { in: contactIds } },
      include: {
        owner: { select: { id: true, name: true, email: true, avatarColor: true } },
      },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.user.findMany({
      where: {
        orgId: actor.orgId,
        status: "ACTIVE",
        role: { in: ["ADMIN", "CAMPAIGN_MANAGER", "REP", "AGENT"] },
      },
      select: { id: true, name: true, email: true, avatarColor: true },
      orderBy: { name: "asc" },
    }),
  ]);

  const bookingIds = bookings.map((b) => b.id);
  const dealIds = deals.map((d) => d.id);

  const auditLogs = await prisma.auditLog.findMany({
    where: {
      orgId: actor.orgId,
      OR: [
        { entity: "Booking", entityId: { in: bookingIds } },
        { entity: "Deal", entityId: { in: dealIds } },
        { entity: "Contact", entityId: contact.id },
      ],
    },
    orderBy: { createdAt: "desc" },
    take: 80,
  });

  const timeline: TimelineEventItem[] = [];

  for (const b of bookings) {
    const label = b.campaign
      ? `${b.campaign.code} · ${b.campaign.name}`
      : b.meetingType?.name ?? "Direct Meeting";

    timeline.push({
      id: `booking-${b.id}`,
      kind: "booking",
      timestamp: b.startAt.toISOString(),
      title: `Meeting: ${label}`,
      subtitle: `${b.contact.name} with ${b.host.name ?? b.host.email}`,
      status: b.status,
      bookingId: b.id,
    });

    if (b.mom) {
      timeline.push({
        id: `mom-${b.mom.id}`,
        kind: "mom",
        timestamp: b.mom.updatedAt.toISOString(),
        title: b.mom.approvedAt
          ? `Approved MoM — ${label}`
          : `Draft AI MoM — ${label}`,
        subtitle: b.mom.summary.slice(0, 180),
        status: b.mom.emailedAt
          ? "EMAILED"
          : b.mom.approvedAt
            ? "APPROVED"
            : "DRAFT",
        bookingId: b.id,
      });
    }

    for (const item of b.actionItems) {
      timeline.push({
        id: `action-${item.id}`,
        kind: "action_item",
        timestamp: (item.completedAt ?? item.createdAt).toISOString(),
        title: item.title,
        subtitle: `Owner: ${item.ownerName}${item.dueDate ? ` · Due ${item.dueDate.toISOString().slice(0, 10)}` : ""}`,
        status: item.completed ? "COMPLETED" : "OPEN",
        bookingId: b.id,
      });
    }

    for (const rem of b.reminders) {
      if (rem.sentAt) {
        timeline.push({
          id: `rem-${rem.id}`,
          kind: "email",
          timestamp: rem.sentAt.toISOString(),
          title: `Reminder email sent (${rem.reminderType === "REMINDER_24H" ? "24h" : "1h"})`,
          subtitle: `Delivered to ${rem.recipientEmail}`,
          status: "SENT",
          bookingId: b.id,
        });
      }
    }
  }

  for (const log of auditLogs) {
    if (log.action === "mom.approved_and_sent") {
      timeline.push({
        id: `audit-${log.id}`,
        kind: "email",
        timestamp: log.createdAt.toISOString(),
        title: "Host-approved MoM email delivered",
        subtitle: "Branded Minutes of Meeting & action items sent to attendees",
        status: "SENT",
        bookingId: log.entity === "Booking" ? log.entityId : undefined,
      });
    } else if (
      log.action === "deal.created" ||
      log.action === "deal.stage_changed"
    ) {
      const details = (log.details ?? {}) as Record<string, unknown>;
      timeline.push({
        id: `audit-${log.id}`,
        kind: "deal",
        timestamp: log.createdAt.toISOString(),
        title:
          log.action === "deal.stage_changed"
            ? `Deal moved: ${String(details.fromStage ?? "")} → ${String(details.toStage ?? "")}`
            : `Deal created: ${String(details.title ?? "Pipeline Deal")}`,
        subtitle: String(details.title ?? ""),
        status: String(details.toStage ?? details.stage ?? ""),
      });
    }
  }

  timeline.sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
  );

  return {
    contact: {
      id: contact.id,
      name: contact.name,
      email: contact.email,
      phone: contact.phone,
      company: contact.company,
      title: contact.title,
      client: contact.client,
      leadOwnerId: contact.leadOwnerId,
      leadOwnerName: contact.leadOwner
        ? (contact.leadOwner.name ?? contact.leadOwner.email)
        : null,
      nextStepTitle: contact.nextStepTitle,
      nextStepDueAt: contact.nextStepDueAt
        ? contact.nextStepDueAt.toISOString().slice(0, 10)
        : null,
    },
    companyContacts,
    deals: deals.map((d) => ({
      id: d.id,
      title: d.title,
      stage: d.stage,
      valueUsd: d.valueUsd,
      bookingId: d.bookingId,
      nextStepTitle: d.nextStepTitle,
      nextStepDueAt: d.nextStepDueAt
        ? d.nextStepDueAt.toISOString().slice(0, 10)
        : null,
      ownerName: d.owner.name ?? d.owner.email,
    })),
    owners: owners.map((u) => ({
      id: u.id,
      name: u.name ?? u.email,
      email: u.email,
    })),
    timeline,
  };
}

export async function updateContactNextStepForActor(
  session: SessionLike | null,
  contactId: string,
  rawBody: unknown,
) {
  const actor = requireRole(session, SALES_PORTAL_ROLES);
  const parsed = UpdateContactNextStepSchema.parse(rawBody);
  const prisma = getPrisma();

  const existing = await prisma.contact.findFirst({
    where: { id: contactId, orgId: actor.orgId },
  });
  if (!existing) {
    throw new SalesServiceError(404, "Contact not found.");
  }

  if (parsed.leadOwnerId) {
    const owner = await prisma.user.findFirst({
      where: { id: parsed.leadOwnerId, orgId: actor.orgId },
      select: { id: true },
    });
    if (!owner) {
      throw new SalesServiceError(400, "Lead owner not found in workspace.");
    }
  }

  const updated = await prisma.contact.update({
    where: { id: existing.id },
    data: {
      ...(parsed.leadOwnerId !== undefined
        ? { leadOwnerId: parsed.leadOwnerId }
        : {}),
      ...(parsed.nextStepTitle !== undefined
        ? { nextStepTitle: parsed.nextStepTitle?.trim() || null }
        : {}),
      ...(parsed.nextStepDueAt !== undefined
        ? { nextStepDueAt: parseOptionalDate(parsed.nextStepDueAt) }
        : {}),
    },
  });

  await prisma.auditLog.create({
    data: {
      orgId: actor.orgId,
      actorId: actor.id,
      action: "contact.next_step_updated",
      entity: "Contact",
      entityId: updated.id,
      details: {
        leadOwnerId: updated.leadOwnerId,
        nextStepTitle: updated.nextStepTitle,
        nextStepDueAt: updated.nextStepDueAt?.toISOString() ?? null,
      },
    },
  });

  return updated;
}
