import { describe, expect, it } from "vitest";
import {
  AuthError,
  SETTINGS_ALLOWED_ROLES,
  CLIENT_WRITE_ROLES,
  AGENT_BOOKING_ROLES,
  assertOrgScope,
  requireRole,
  type SessionLike,
} from "./permissions";
import type { AppRole } from "@/features/auth/lib/roles";

function makeSession(role: AppRole, orgId = "org-taraj"): SessionLike {
  return {
    user: {
      id: `user-${role.toLowerCase()}`,
      orgId,
      role,
      email: `${role.toLowerCase()}@tarajglobal.io`,
      name: `${role} User`,
    },
  };
}

describe("Server-side RBAC (requireRole & assertOrgScope)", () => {
  it("throws 401 when session is missing or incomplete", () => {
    expect(() => requireRole(null, ["ADMIN"])).toThrow(AuthError);
    try {
      requireRole(null, ["ADMIN"]);
    } catch (err) {
      expect(err).toBeInstanceOf(AuthError);
      expect((err as AuthError).status).toBe(401);
    }

    expect(() =>
      requireRole({ user: { id: "u1", email: "a@b.com", role: "ADMIN" } }, ["ADMIN"]),
    ).toThrow(AuthError);
  });

  it("allows ADMIN into Settings and blocks AGENT, REP, CAMPAIGN_MANAGER, CLIENT_VIEWER with 403", () => {
    const actor = requireRole(makeSession("ADMIN"), SETTINGS_ALLOWED_ROLES);
    expect(actor.role).toBe("ADMIN");
    expect(actor.orgId).toBe("org-taraj");

    const deniedRoles: AppRole[] = ["AGENT", "REP", "CAMPAIGN_MANAGER", "CLIENT_VIEWER"];
    for (const role of deniedRoles) {
      try {
        requireRole(makeSession(role), SETTINGS_ALLOWED_ROLES);
        throw new Error(`Expected ${role} to be blocked`);
      } catch (err) {
        expect(err).toBeInstanceOf(AuthError);
        expect((err as AuthError).status).toBe(403);
      }
    }
  });

  it("allows ADMIN and CAMPAIGN_MANAGER to write clients, but blocks REP and AGENT", () => {
    expect(requireRole(makeSession("ADMIN"), CLIENT_WRITE_ROLES).role).toBe("ADMIN");
    expect(requireRole(makeSession("CAMPAIGN_MANAGER"), CLIENT_WRITE_ROLES).role).toBe(
      "CAMPAIGN_MANAGER",
    );
    expect(() => requireRole(makeSession("REP"), CLIENT_WRITE_ROLES)).toThrow(AuthError);
    expect(() => requireRole(makeSession("AGENT"), CLIENT_WRITE_ROLES)).toThrow(AuthError);
  });

  it("allows AGENT into campaign booking flows while blocking CLIENT_VIEWER", () => {
    expect(requireRole(makeSession("AGENT"), AGENT_BOOKING_ROLES).role).toBe("AGENT");
    expect(() => requireRole(makeSession("CLIENT_VIEWER"), AGENT_BOOKING_ROLES)).toThrow(
      AuthError,
    );
  });

  it("enforces strict multi-tenant org isolation via assertOrgScope", () => {
    const actor = requireRole(makeSession("ADMIN", "org-1"), ["ADMIN"]);
    expect(() => assertOrgScope(actor, "org-1")).not.toThrow();
    expect(() => assertOrgScope(actor, "org-2")).toThrow(AuthError);
  });
});
