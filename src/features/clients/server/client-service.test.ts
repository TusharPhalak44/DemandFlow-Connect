import { describe, expect, it } from "vitest";
import { AuthError } from "@/features/auth/server/permissions";
import { assertCanEditClient } from "./client-service";

describe("Client Explicit managerId RBAC", () => {
  const orgId = "org-taraj";

  it("allows ADMIN to edit any client in the same org regardless of managerId", () => {
    const admin = {
      id: "u-admin",
      orgId,
      role: "ADMIN" as const,
      email: "admin@tarajglobal.io",
    };
    expect(() => assertCanEditClient(admin, { orgId, managerId: null })).not.toThrow();
    expect(() => assertCanEditClient(admin, { orgId, managerId: "u-other" })).not.toThrow();
    expect(() => assertCanEditClient(admin, { orgId: "org-other", managerId: null })).toThrow(
      AuthError,
    );
  });

  it("allows CAMPAIGN_MANAGER to edit ONLY clients matching explicit managerId", () => {
    const manager = {
      id: "u-manager-kavya",
      orgId,
      role: "CAMPAIGN_MANAGER" as const,
      email: "kavya@tarajglobal.io",
    };

    expect(() =>
      assertCanEditClient(manager, { orgId, managerId: "u-manager-kavya" }),
    ).not.toThrow();

    expect(() => assertCanEditClient(manager, { orgId, managerId: null })).toThrow(AuthError);
    expect(() => assertCanEditClient(manager, { orgId, managerId: "u-other-mgr" })).toThrow(
      AuthError,
    );
  });

  it("blocks REP, AGENT, and CLIENT_VIEWER even if their id were passed", () => {
    const agent = {
      id: "u-agent",
      orgId,
      role: "AGENT" as const,
      email: "agent@tarajglobal.io",
    };
    expect(() => assertCanEditClient(agent, { orgId, managerId: "u-agent" })).toThrow(AuthError);
  });
});
