import { describe, expect, it } from "vitest";
import { assertOrgScope, AuthError, requireRole } from "@/features/auth/server/permissions";
import { SALES_PORTAL_ROLES } from "@/features/sales/server/sales-service";
import {
  filterApprovedMomsForClient,
  PortalAccessError,
  resolvePortalClientScope,
  sanitizeLogoUrl,
} from "./portal-service";

describe("Tenant Isolation & Client Portal (CLIENT_VIEWER) Security Boundaries", () => {
  it("blocks cross-organization access with 403", () => {
    const actorOrgA = {
      id: "user-a",
      orgId: "org-a",
      role: "ADMIN" as const,
      email: "admin@orga.io",
    };

    expect(() => assertOrgScope(actorOrgA, "org-b")).toThrow(AuthError);
    expect(() => assertOrgScope(actorOrgA, "org-a")).not.toThrow();
  });

  it("restricts CLIENT_VIEWER strictly to their own assigned clientId", () => {
    expect(
      resolvePortalClientScope({
        actorRole: "CLIENT_VIEWER",
        assignedClientId: "client-1010",
        requestedClientId: null,
      }),
    ).toBe("client-1010");

    expect(() =>
      resolvePortalClientScope({
        actorRole: "CLIENT_VIEWER",
        assignedClientId: "client-1010",
        requestedClientId: "client-1024",
      }),
    ).toThrow(AuthError);

    expect(() =>
      resolvePortalClientScope({
        actorRole: "CLIENT_VIEWER",
        assignedClientId: null,
      }),
    ).toThrow(AuthError);
  });

  it("exposes ONLY approved MoMs to CLIENT_VIEWER and strips internal objections", () => {
    const filtered = filterApprovedMomsForClient([
      {
        id: "mom-draft",
        bookingId: "b1",
        summary: "Internal draft not ready for client",
        keyPoints: ["Draft bullet"],
        decisions: [],
        objections: ["Internal confidential pricing objection"],
        nextSteps: ["Review internally"],
        approvedAt: null,
        emailedAt: null,
      },
      {
        id: "mom-approved",
        bookingId: "b2",
        summary: "Approved client recap",
        keyPoints: ["Pilot scope aligned"],
        decisions: ["Start 15-rep pilot"],
        objections: ["Internal objection should never appear"],
        nextSteps: ["Share sandbox link"],
        approvedAt: new Date("2026-12-08T12:00:00.000Z"),
        emailedAt: new Date("2026-12-08T12:05:00.000Z"),
      },
    ]);

    expect(filtered).toHaveLength(1);
    expect(filtered[0]!.id).toBe("mom-approved");
    expect("objections" in filtered[0]!).toBe(false);
  });

  it("rejects CLIENT_VIEWER on Sales Portal routes and blocks unsafe logo URLs", () => {
    const viewerSession = {
      user: {
        id: "u-viewer",
        orgId: "org-1",
        role: "CLIENT_VIEWER" as const,
        email: "viewer@vantascale.io",
      },
    };

    expect(() => requireRole(viewerSession, SALES_PORTAL_ROLES)).toThrow(
      AuthError,
    );

    expect(() => sanitizeLogoUrl("javascript:alert(1)")).toThrow(
      PortalAccessError,
    );
    expect(sanitizeLogoUrl("https://cdn.vantascale.io/logo.svg")).toBe(
      "https://cdn.vantascale.io/logo.svg",
    );
    expect(sanitizeLogoUrl("/icon.svg")).toBe("/icon.svg");
  });
});
