import { describe, expect, it } from "vitest";
import { AuthError, type SessionActor } from "./permissions";
import {
  assertActorCanAccessBooking,
  assertActorCanDownloadRecording,
  assertActorCanReadMom,
  buildRoleBookingWhere,
  buildRoleCampaignWhere,
  buildRoleClientWhere,
  UNMATCHABLE_UUID,
} from "./rbac-scope";

const ORG_A = "11111111-1111-4111-8111-111111111111";
const ORG_B = "22222222-2222-4222-8222-222222222222";
const CLIENT_1 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const CLIENT_2 = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const CAMP_1 = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const CAMP_2 = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";

function makeActor(role: SessionActor["role"], id = "user-1", orgId = ORG_A): SessionActor {
  return { id, orgId, role, email: `${role.toLowerCase()}@example.com`, name: role };
}

describe("RBAC role & tenant isolation scope guards", () => {
  it("scopes CLIENT_VIEWER queries strictly to assignedClientId and fails closed when unassigned", () => {
    const viewer = makeActor("CLIENT_VIEWER", "viewer-1");

    const assignedBookingWhere = buildRoleBookingWhere({
      actor: viewer,
      assignedClientId: CLIENT_1,
    });
    expect(assignedBookingWhere).toEqual({
      orgId: ORG_A,
      campaign: { clientId: CLIENT_1 },
    });

    const unassignedBookingWhere = buildRoleBookingWhere({
      actor: viewer,
      assignedClientId: null,
    });
    expect(unassignedBookingWhere).toEqual({
      orgId: ORG_A,
      id: UNMATCHABLE_UUID,
    });

    expect(buildRoleClientWhere({ actor: viewer, assignedClientId: CLIENT_1 })).toEqual({
      orgId: ORG_A,
      archivedAt: null,
      id: CLIENT_1,
    });

    expect(buildRoleCampaignWhere({ actor: viewer, assignedClientId: null })).toEqual({
      orgId: ORG_A,
      archivedAt: null,
      clientId: UNMATCHABLE_UUID,
    });
  });

  it("blocks CLIENT_VIEWER from accessing another client's booking or personal (non-campaign) bookings", () => {
    const viewer = makeActor("CLIENT_VIEWER", "viewer-1");

    // Own client booking -> allowed
    expect(() =>
      assertActorCanAccessBooking(
        { actor: viewer, assignedClientId: CLIENT_1 },
        {
          orgId: ORG_A,
          hostUserId: "rep-1",
          bookedByUserId: "agent-1",
          campaignId: CAMP_1,
          clientId: CLIENT_1,
          clientManagerId: "mgr-1",
        },
      ),
    ).not.toThrow();

    // Another client's booking -> 403
    expect(() =>
      assertActorCanAccessBooking(
        { actor: viewer, assignedClientId: CLIENT_1 },
        {
          orgId: ORG_A,
          hostUserId: "rep-1",
          bookedByUserId: "agent-1",
          campaignId: CAMP_2,
          clientId: CLIENT_2,
          clientManagerId: "mgr-1",
        },
      ),
    ).toThrow(AuthError);

    // Personal booking with clientId: null -> 403
    expect(() =>
      assertActorCanAccessBooking(
        { actor: viewer, assignedClientId: CLIENT_1 },
        {
          orgId: ORG_A,
          hostUserId: "rep-1",
          bookedByUserId: null,
          campaignId: null,
          clientId: null,
          clientManagerId: null,
        },
      ),
    ).toThrow(AuthError);
  });

  it("blocks CLIENT_VIEWER from downloading internal recordings and reading unapproved MoMs", () => {
    const viewer = makeActor("CLIENT_VIEWER", "viewer-1");

    expect(() =>
      assertActorCanDownloadRecording(
        { actor: viewer, assignedClientId: CLIENT_1 },
        {
          orgId: ORG_A,
          hostUserId: "rep-1",
          bookedByUserId: "agent-1",
          campaignId: CAMP_1,
          clientId: CLIENT_1,
          clientManagerId: "mgr-1",
        },
      ),
    ).toThrow(AuthError);

    expect(() => assertActorCanReadMom("CLIENT_VIEWER", null)).toThrow(AuthError);
    expect(() => assertActorCanReadMom("CLIENT_VIEWER", new Date())).not.toThrow();
    expect(() => assertActorCanReadMom("REP", null)).not.toThrow();
  });

  it("scopes AGENT to assigned campaigns or self-booked rows only", () => {
    const agent = makeActor("AGENT", "agent-1");

    expect(() =>
      assertActorCanAccessBooking(
        { actor: agent, agentCampaignIds: [CAMP_1] },
        {
          orgId: ORG_A,
          hostUserId: "rep-1",
          bookedByUserId: "agent-2",
          campaignId: CAMP_1,
          clientId: CLIENT_1,
          clientManagerId: "mgr-1",
        },
      ),
    ).not.toThrow();

    expect(() =>
      assertActorCanAccessBooking(
        { actor: agent, agentCampaignIds: [CAMP_1] },
        {
          orgId: ORG_A,
          hostUserId: "rep-1",
          bookedByUserId: "agent-2",
          campaignId: CAMP_2,
          clientId: CLIENT_2,
          clientManagerId: "mgr-1",
        },
      ),
    ).toThrow(AuthError);
  });

  it("enforces cross-org isolation even for ADMIN", () => {
    const adminOrgA = makeActor("ADMIN", "admin-1", ORG_A);

    expect(() =>
      assertActorCanAccessBooking(
        { actor: adminOrgA },
        {
          orgId: ORG_B,
          hostUserId: "rep-b",
          bookedByUserId: null,
          campaignId: null,
          clientId: null,
          clientManagerId: null,
        },
      ),
    ).toThrow(AuthError);
  });
});
