import type { AppRole } from "@/features/auth/lib/roles";

export interface SessionActor {
  id: string;
  orgId: string;
  role: AppRole;
  email: string;
  name?: string | null;
}

export interface SessionLike {
  user?: Partial<SessionActor> | null;
}

export class AuthError extends Error {
  public readonly status: 401 | 403;

  constructor(status: 401 | 403, message: string) {
    super(message);
    this.name = "AuthError";
    this.status = status;
  }
}

/**
 * Server-side authorization guard required in every Server Action, Route Handler,
 * and protected Server Component. Never rely on UI hiding alone.
 */
export function requireRole(
  session: SessionLike | null | undefined,
  allowedRoles: readonly AppRole[],
): SessionActor {
  const user = session?.user;
  if (!user || !user.id || !user.orgId || !user.role || !user.email) {
    throw new AuthError(401, "Authentication required");
  }

  if (!allowedRoles.includes(user.role)) {
    throw new AuthError(
      403,
      `Forbidden: role ${user.role} does not have access (requires ${allowedRoles.join(" or ")})`,
    );
  }

  return {
    id: user.id,
    orgId: user.orgId,
    role: user.role,
    email: user.email,
    name: user.name ?? null,
  };
}

/**
 * Verifies multi-tenant isolation so an authenticated user in Org A can never
 * read or mutate a resource belonging to Org B.
 */
export function assertOrgScope(actor: SessionActor, resourceOrgId: string): void {
  if (!resourceOrgId || actor.orgId !== resourceOrgId) {
    throw new AuthError(403, "Forbidden: cross-organization access denied");
  }
}

export const SETTINGS_ALLOWED_ROLES: readonly AppRole[] = ["ADMIN"];
export const CLIENT_WRITE_ROLES: readonly AppRole[] = ["ADMIN", "CAMPAIGN_MANAGER"];
export const CAMPAIGN_WRITE_ROLES: readonly AppRole[] = ["ADMIN", "CAMPAIGN_MANAGER"];
export const HOST_MEETING_ROLES: readonly AppRole[] = ["ADMIN", "CAMPAIGN_MANAGER", "REP"];
export const AGENT_BOOKING_ROLES: readonly AppRole[] = ["ADMIN", "CAMPAIGN_MANAGER", "AGENT"];

export function canAccessSettings(role: AppRole | undefined | null): boolean {
  return role === "ADMIN";
}
