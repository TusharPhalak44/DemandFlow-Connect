import { z } from "zod";
import { getPrisma } from "@/lib/db";
import {
  assertOrgScope,
  AuthError,
  CLIENT_WRITE_ROLES,
  requireRole,
  type SessionLike,
} from "@/features/auth/server/permissions";
import type { AppRole } from "@/features/auth/lib/roles";
import { computeAnalyticsReport } from "@/features/analytics/lib/compute-analytics";

export const PORTAL_VIEW_ROLES: readonly AppRole[] = [
  "ADMIN",
  "CAMPAIGN_MANAGER",
  "CLIENT_VIEWER",
];

export class PortalAccessError extends Error {
  public readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = "PortalAccessError";
  }
}

export function sanitizeLogoUrl(raw: string | null | undefined): string | null {
  if (!raw || !raw.trim()) return null;
  const trimmed = raw.trim();
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
  } catch {
    // invalid URL
  }
  throw new PortalAccessError(
    400,
    "Logo URL must be a valid https:// URL or relative / path.",
  );
}

/**
 * Pure client-scope resolver guaranteeing CLIENT_VIEWER users can ONLY ever read
 * their own assigned clientId and never cross into another client's data.
 */
export function resolvePortalClientScope(params: {
  actorRole: AppRole;
  assignedClientId: string | null;
  requestedClientId?: string | null;
}): string {
  if (params.actorRole === "CLIENT_VIEWER") {
    if (!params.assignedClientId) {
      throw new AuthError(
        403,
        "Your client viewer account is not assigned to a client workspace yet.",
      );
    }
    if (
      params.requestedClientId &&
      params.requestedClientId !== params.assignedClientId
    ) {
      throw new AuthError(
        403,
        "Forbidden: client viewers may only access their assigned client portal.",
      );
    }
    return params.assignedClientId;
  }

  return params.requestedClientId || params.assignedClientId || "";
}

export interface RawPortalMom {
  id: string;
  bookingId: string;
  summary: string;
  keyPoints: string[];
  decisions: string[];
  objections?: string[];
  nextSteps: string[];
  approvedAt: Date | null;
  emailedAt: Date | null;
}

export interface ClientSafeMomDTO {
  id: string;
  bookingId: string;
  summary: string;
  keyPoints: string[];
  decisions: string[];
  nextSteps: string[];
  approvedAt: string;
  emailedAt: string | null;
}

/**
 * Client Portal privacy boundary: ONLY approved MoMs are exposed, and internal
 * sales objections are never leaked to external client viewers.
 */
export function filterApprovedMomsForClient(
  moms: RawPortalMom[],
): ClientSafeMomDTO[] {
  return moms
    .filter((m) => m.approvedAt !== null)
    .map((m) => ({
      id: m.id,
      bookingId: m.bookingId,
      summary: m.summary,
      keyPoints: m.keyPoints,
      decisions: m.decisions,
      nextSteps: m.nextSteps,
      approvedAt: m.approvedAt!.toISOString(),
      emailedAt: m.emailedAt ? m.emailedAt.toISOString() : null,
    }));
}

const UpdateBrandingSchema = z.object({
  logoUrl: z.string().max(500).nullable().optional(),
  portalTitle: z.string().max(120).nullable().optional(),
  brandColorId: z.number().int().min(1).max(12).optional(),
});

function toStringList(v: unknown): string[] {
  return Array.isArray(v)
    ? v.filter((x): x is string => typeof x === "string")
    : [];
}

export async function getClientPortalData(
  session: SessionLike | null,
  requestedClientId?: string | null,
) {
  const actor = requireRole(session, PORTAL_VIEW_ROLES);
  const prisma = getPrisma();

  const dbUser = await prisma.user.findUnique({
    where: { id: actor.id },
    select: { clientId: true, timezone: true },
  });

  const viewerTimezone = dbUser?.timezone || "Asia/Kolkata";

  let targetClientId = resolvePortalClientScope({
    actorRole: actor.role,
    assignedClientId: dbUser?.clientId ?? null,
    requestedClientId,
  });

  // Admins / Managers can switch between clients they can view
  const availableClients =
    actor.role === "CLIENT_VIEWER"
      ? []
      : await prisma.client.findMany({
          where: {
            orgId: actor.orgId,
            archivedAt: null,
            ...(actor.role === "CAMPAIGN_MANAGER"
              ? { managerId: actor.id }
              : {}),
          },
          select: { id: true, code: true, name: true },
          orderBy: { code: "asc" },
        });

  if (!targetClientId && availableClients.length > 0) {
    targetClientId = availableClients[0]!.id;
  }

  if (!targetClientId) {
    throw new PortalAccessError(404, "No client workspace available for portal.");
  }

  const client = await prisma.client.findUnique({
    where: { id: targetClientId },
    include: {
      organization: { select: { id: true, name: true } },
    },
  });

  if (!client) {
    throw new PortalAccessError(404, "Client not found.");
  }

  assertOrgScope(actor, client.orgId);

  if (
    actor.role === "CAMPAIGN_MANAGER" &&
    client.managerId !== actor.id
  ) {
    throw new AuthError(403, "Forbidden: you can only preview your managed clients.");
  }

  const [campaigns, bookings] = await Promise.all([
    prisma.campaign.findMany({
      where: {
        orgId: actor.orgId,
        clientId: client.id,
        archivedAt: null,
      },
      include: {
        _count: { select: { bookings: true } },
      },
      orderBy: { code: "asc" },
    }),
    prisma.booking.findMany({
      where: {
        orgId: actor.orgId,
        campaign: { clientId: client.id },
      },
      include: {
        campaign: { select: { id: true, code: true, name: true, colorId: true } },
        contact: { select: { name: true, company: true } },
        host: { select: { id: true, name: true, email: true } },
        bookedBy: { select: { id: true, name: true, email: true } },
        mom: true,
        actionItems: {
          orderBy: { createdAt: "asc" },
        },
        deals: { select: { stage: true } },
      },
      orderBy: { startAt: "desc" },
      take: 250,
    }),
  ]);

  const rawMoms: RawPortalMom[] = bookings
    .filter((b) => b.mom !== null)
    .map((b) => ({
      id: b.mom!.id,
      bookingId: b.id,
      summary: b.mom!.summary,
      keyPoints: toStringList(b.mom!.keyPoints),
      decisions: toStringList(b.mom!.decisions),
      objections: toStringList(b.mom!.objections),
      nextSteps: toStringList(b.mom!.nextSteps),
      approvedAt: b.mom!.approvedAt,
      emailedAt: b.mom!.emailedAt,
    }));

  const approvedMoms = filterApprovedMomsForClient(rawMoms);
  const bookingById = new Map(bookings.map((b) => [b.id, b]));

  const analytics = computeAnalyticsReport(
    bookings.map((b) => ({
      id: b.id,
      status: b.status,
      createdAt: b.createdAt,
      startAt: b.startAt,
      clientId: client.id,
      clientLabel: `${client.code} · ${client.name}`,
      campaignId: b.campaign?.id ?? null,
      campaignLabel: b.campaign
        ? `${b.campaign.code} · ${b.campaign.name}`
        : "Direct",
      repId: b.host.id,
      repLabel: b.host.name ?? b.host.email,
      agentId: b.bookedBy?.id ?? null,
      agentLabel: b.bookedBy
        ? (b.bookedBy.name ?? b.bookedBy.email)
        : "Self-Booked",
      hasQualifiedConversion: b.deals.some(
        (d) =>
          d.stage === "QUALIFIED" ||
          d.stage === "PROPOSAL" ||
          d.stage === "CLOSED_WON",
      ),
    })),
    viewerTimezone,
  );

  return {
    viewerRole: actor.role,
    viewerTimezone,
    availableClients,
    client: {
      id: client.id,
      code: client.code,
      name: client.name,
      industry: client.industry,
      logoUrl: client.logoUrl,
      portalTitle: client.portalTitle ?? `${client.name} Meeting Portal`,
      brandColorId: client.brandColorId,
      orgName: client.organization.name,
    },
    campaigns: campaigns.map((c) => ({
      id: c.id,
      code: c.code,
      name: c.name,
      status: c.status,
      colorId: c.colorId,
      bookingCount: c._count.bookings,
    })),
    bookings: bookings.map((b) => ({
      id: b.id,
      startAt: b.startAt.toISOString(),
      endAt: b.endAt.toISOString(),
      status: b.status,
      campaignCode: b.campaign?.code ?? null,
      campaignName: b.campaign?.name ?? "Direct Meeting",
      colorId: b.campaign?.colorId ?? client.brandColorId,
      contactName: b.contact.name,
      contactCompany: b.contact.company,
      hostName: b.host.name ?? b.host.email,
      hasApprovedMom: Boolean(b.mom?.approvedAt),
    })),
    approvedMoms: approvedMoms.map((mom) => {
      const booking = bookingById.get(mom.bookingId);
      return {
        ...mom,
        meetingDateIso: booking?.startAt.toISOString() ?? mom.approvedAt,
        campaignLabel: booking?.campaign
          ? `${booking.campaign.code} · ${booking.campaign.name}`
          : "Meeting",
        contactName: booking?.contact.name ?? "Attendee",
        hostName: booking?.host.name ?? booking?.host.email ?? "Host",
        actionItems: (booking?.actionItems ?? []).map((it) => ({
          id: it.id,
          title: it.title,
          ownerName: it.ownerName,
          dueDate: it.dueDate ? it.dueDate.toISOString().slice(0, 10) : null,
          completed: it.completed,
        })),
      };
    }),
    analytics,
  };
}

export async function updateClientBrandingForActor(
  session: SessionLike | null,
  clientId: string,
  rawBody: unknown,
) {
  const actor = requireRole(session, CLIENT_WRITE_ROLES);
  const parsed = UpdateBrandingSchema.parse(rawBody);
  const prisma = getPrisma();

  const client = await prisma.client.findUnique({ where: { id: clientId } });
  if (!client) {
    throw new PortalAccessError(404, "Client not found.");
  }
  assertOrgScope(actor, client.orgId);

  if (actor.role === "CAMPAIGN_MANAGER" && client.managerId !== actor.id) {
    throw new AuthError(
      403,
      "Campaign managers can only update branding for their assigned clients.",
    );
  }

  const safeLogoUrl =
    parsed.logoUrl !== undefined ? sanitizeLogoUrl(parsed.logoUrl) : undefined;

  const updated = await prisma.client.update({
    where: { id: client.id },
    data: {
      ...(safeLogoUrl !== undefined ? { logoUrl: safeLogoUrl } : {}),
      ...(parsed.portalTitle !== undefined
        ? { portalTitle: parsed.portalTitle?.trim() || null }
        : {}),
      ...(parsed.brandColorId !== undefined
        ? { brandColorId: parsed.brandColorId }
        : {}),
    },
    select: {
      id: true,
      logoUrl: true,
      portalTitle: true,
      brandColorId: true,
    },
  });

  await prisma.auditLog.create({
    data: {
      orgId: actor.orgId,
      actorId: actor.id,
      action: "client.branding_updated",
      entity: "Client",
      entityId: client.id,
      details: updated,
    },
  });

  return updated;
}
