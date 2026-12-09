import type { Prisma } from "@prisma/client";
import {
  assertOrgScope,
  AuthError,
  type SessionActor,
} from "@/features/auth/server/permissions";

/**
 * Sentinel UUID that matches zero rows when a CLIENT_VIEWER has no assigned
 * clientId or an AGENT has no campaign assignments, ensuring queries fail
 * closed instead of falling through to org-wide access.
 */
export const UNMATCHABLE_UUID = "00000000-0000-0000-0000-000000000000";

export interface RoleScopeContext {
  actor: SessionActor;
  assignedClientId?: string | null;
  agentCampaignIds?: string[];
}

export interface BookingAccessTarget {
  orgId: string;
  hostUserId: string;
  bookedByUserId: string | null;
  campaignId: string | null;
  clientId: string | null;
  clientManagerId: string | null;
}

/**
 * Builds a strict Prisma BookingWhereInput scoped to the actor's role and org.
 * Guaranteed fail-closed for CLIENT_VIEWER without an assigned clientId.
 */
export function buildRoleBookingWhere(
  ctx: RoleScopeContext,
): Prisma.BookingWhereInput {
  const { actor, assignedClientId, agentCampaignIds = [] } = ctx;

  if (actor.role === "ADMIN") {
    return { orgId: actor.orgId };
  }

  if (actor.role === "CAMPAIGN_MANAGER") {
    return {
      orgId: actor.orgId,
      OR: [
        { hostUserId: actor.id },
        { campaign: { client: { managerId: actor.id } } },
      ],
    };
  }

  if (actor.role === "REP") {
    return {
      orgId: actor.orgId,
      hostUserId: actor.id,
    };
  }

  if (actor.role === "AGENT") {
    return {
      orgId: actor.orgId,
      OR: [
        ...(agentCampaignIds.length > 0
          ? [{ campaignId: { in: agentCampaignIds } }]
          : []),
        { bookedByUserId: actor.id },
      ],
    };
  }

  // CLIENT_VIEWER: strictly limited to bookings belonging to their assigned clientId
  if (!assignedClientId) {
    return {
      orgId: actor.orgId,
      id: UNMATCHABLE_UUID,
    };
  }

  return {
    orgId: actor.orgId,
    campaign: {
      clientId: assignedClientId,
    },
  };
}

/**
 * Builds a strict Prisma ClientWhereInput scoped to the actor's role and org.
 */
export function buildRoleClientWhere(
  ctx: RoleScopeContext,
): Prisma.ClientWhereInput {
  const { actor, assignedClientId, agentCampaignIds = [] } = ctx;

  if (actor.role === "ADMIN" || actor.role === "REP") {
    return { orgId: actor.orgId, archivedAt: null };
  }

  if (actor.role === "CAMPAIGN_MANAGER") {
    return { orgId: actor.orgId, managerId: actor.id, archivedAt: null };
  }

  if (actor.role === "AGENT") {
    return {
      orgId: actor.orgId,
      archivedAt: null,
      campaigns: {
        some: {
          id: {
            in: agentCampaignIds.length > 0 ? agentCampaignIds : [UNMATCHABLE_UUID],
          },
        },
      },
    };
  }

  // CLIENT_VIEWER
  return {
    orgId: actor.orgId,
    archivedAt: null,
    id: assignedClientId || UNMATCHABLE_UUID,
  };
}

/**
 * Builds a strict Prisma CampaignWhereInput scoped to the actor's role and org.
 */
export function buildRoleCampaignWhere(
  ctx: RoleScopeContext,
): Prisma.CampaignWhereInput {
  const { actor, assignedClientId, agentCampaignIds = [] } = ctx;

  if (actor.role === "ADMIN") {
    return { orgId: actor.orgId, archivedAt: null };
  }

  if (actor.role === "CAMPAIGN_MANAGER") {
    return {
      orgId: actor.orgId,
      archivedAt: null,
      client: { managerId: actor.id, archivedAt: null },
    };
  }

  if (actor.role === "AGENT") {
    return {
      orgId: actor.orgId,
      archivedAt: null,
      id: {
        in: agentCampaignIds.length > 0 ? agentCampaignIds : [UNMATCHABLE_UUID],
      },
    };
  }

  if (actor.role === "REP") {
    return {
      orgId: actor.orgId,
      archivedAt: null,
      members: { some: { userId: actor.id, memberRole: "REP" } },
    };
  }

  // CLIENT_VIEWER
  return {
    orgId: actor.orgId,
    archivedAt: null,
    clientId: assignedClientId || UNMATCHABLE_UUID,
  };
}

/**
 * Throws AuthError(403) if the actor is not authorized to read a specific booking.
 */
export function assertActorCanAccessBooking(
  ctx: RoleScopeContext,
  booking: BookingAccessTarget,
): void {
  const { actor, assignedClientId, agentCampaignIds = [] } = ctx;
  assertOrgScope(actor, booking.orgId);

  if (actor.role === "ADMIN") return;

  if (actor.role === "CAMPAIGN_MANAGER") {
    const allowed =
      booking.clientManagerId === actor.id || booking.hostUserId === actor.id;
    if (!allowed) {
      throw new AuthError(403, "You do not have access to this client's booking.");
    }
    return;
  }

  if (actor.role === "REP") {
    if (booking.hostUserId !== actor.id) {
      throw new AuthError(403, "You can only access your own hosted meetings.");
    }
    return;
  }

  if (actor.role === "AGENT") {
    const inAssignedCampaign = Boolean(
      booking.campaignId && agentCampaignIds.includes(booking.campaignId),
    );
    const bookedBySelf = booking.bookedByUserId === actor.id;
    if (!inAssignedCampaign && !bookedBySelf) {
      throw new AuthError(403, "You can only access bookings for your assigned campaigns.");
    }
    return;
  }

  // CLIENT_VIEWER
  if (!assignedClientId || !booking.clientId || booking.clientId !== assignedClientId) {
    throw new AuthError(
      403,
      "Forbidden: client viewers may only access bookings for their assigned client workspace.",
    );
  }
}

/**
 * Enforces that recordings are internal-only (blocked for CLIENT_VIEWER) and
 * strictly role-scoped for all internal roles.
 */
export function assertActorCanDownloadRecording(
  ctx: RoleScopeContext,
  booking: BookingAccessTarget,
): void {
  if (ctx.actor.role === "CLIENT_VIEWER") {
    throw new AuthError(
      403,
      "Forbidden: raw meeting recordings are internal-only. View approved Minutes of Meeting in the Client Portal.",
    );
  }
  assertActorCanAccessBooking(ctx, booking);
}

/**
 * Enforces that CLIENT_VIEWER may only read/export host-approved MoMs.
 */
export function assertActorCanReadMom(
  role: SessionActor["role"],
  momApprovedAt: Date | string | null | undefined,
): void {
  if (role === "CLIENT_VIEWER" && !momApprovedAt) {
    throw new AuthError(
      403,
      "Forbidden: client viewers may only access host-approved Minutes of Meeting.",
    );
  }
}
