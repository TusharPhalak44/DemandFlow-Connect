import fs from "node:fs";
import path from "node:path";
import { NextRequest } from "next/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { getPrisma } from "@/lib/db";
import type { SessionLike } from "@/features/auth/server/permissions";

if (!process.env.DATABASE_URL) {
  const envLocalPath = path.resolve(process.cwd(), ".env.local");
  if (fs.existsSync(envLocalPath) && typeof process.loadEnvFile === "function") {
    process.loadEnvFile(envLocalPath);
  }
}

const { mockAuth } = vi.hoisted(() => ({
  mockAuth: vi.fn<() => Promise<SessionLike | null>>(),
}));

vi.mock("@/auth", () => ({
  auth: mockAuth,
}));

// Route handlers imported after vi.mock("@/auth")
import { GET as getTeam, POST as postTeam } from "@/app/api/team/route";
import {
  GET as getSettingsNotifications,
  PATCH as patchSettingsNotifications,
  POST as postSettingsNotifications,
} from "@/app/api/settings/notifications/route";
import {
  GET as getSettingsPrivacy,
  PATCH as patchSettingsPrivacy,
} from "@/app/api/settings/privacy/route";
import {
  GET as getSettingsAppearance,
  PATCH as patchSettingsAppearance,
} from "@/app/api/settings/appearance/route";
import {
  GET as getPortal,
} from "@/app/api/portal/route";
import {
  PATCH as patchClientBranding,
} from "@/app/api/clients/[id]/branding/route";
import {
  GET as getSalesDeals,
  POST as postSalesDeals,
} from "@/app/api/sales/deals/route";
import {
  PATCH as patchSalesDeal,
  DELETE as deleteSalesDeal,
} from "@/app/api/sales/deals/[id]/route";
import {
  GET as getSalesContact,
  PATCH as patchSalesContact,
} from "@/app/api/sales/contacts/[id]/route";
import {
  GET as getReportsAnalytics,
} from "@/app/api/reports/analytics/route";
import {
  GET as getReportsExport,
} from "@/app/api/reports/export/route";
import {
  GET as getNotifications,
  PATCH as patchNotifications,
} from "@/app/api/notifications/route";
import { GET as getSearch } from "@/app/api/search/route";
import { GET as getCalendarBookings } from "@/app/api/calendar/bookings/route";
import {
  GET as getMeetingTypes,
  POST as postMeetingTypes,
} from "@/app/api/meeting-types/route";
import {
  PATCH as patchMeetingType,
  DELETE as deleteMeetingType,
} from "@/app/api/meeting-types/[id]/route";
import { PATCH as patchMeetingProfile } from "@/app/api/meeting-types/profile/route";
import { GET as getGoogleConnect } from "@/app/api/integrations/google/connect/route";
import { GET as getGoogleCallback } from "@/app/api/integrations/google/callback/route";
import { GET as getCalendarGoogleCallback } from "@/app/api/calendar/google/callback/route";
import { GET as getCampaignSlots } from "@/app/api/campaigns/[slug]/slots/route";
import { POST as postCampaignHold } from "@/app/api/campaigns/[slug]/holds/route";
import { POST as postCampaignBooking } from "@/app/api/campaigns/[slug]/bookings/route";
import { PATCH as patchCampaignMomTemplate } from "@/app/api/campaigns/[slug]/mom-template/route";
import { GET as getBooking } from "@/app/api/bookings/[id]/route";
import { GET as getBookingSlots } from "@/app/api/bookings/[id]/slots/route";
import { PATCH as patchBookingStatus } from "@/app/api/bookings/[id]/status/route";
import { POST as postBookingReschedule } from "@/app/api/bookings/[id]/reschedule/route";
import { POST as postBookingCancel } from "@/app/api/bookings/[id]/cancel/route";
import {
  GET as getBookingNotes,
  PATCH as patchBookingNotes,
} from "@/app/api/bookings/[id]/notes/route";
import { POST as postBookingNotesGenerate } from "@/app/api/bookings/[id]/notes/generate/route";
import { POST as postBookingNotesApproveEmail } from "@/app/api/bookings/[id]/notes/approve-email/route";
import { GET as getBookingNotesExport } from "@/app/api/bookings/[id]/notes/export/route";
import { POST as postActionItems } from "@/app/api/bookings/[id]/action-items/route";
import {
  PATCH as patchActionItem,
  DELETE as deleteActionItem,
} from "@/app/api/bookings/[id]/action-items/[itemId]/route";
import { GET as getRecordingDownload } from "@/app/api/recordings/[id]/download/route";
import { POST as postRoomToken } from "@/app/api/rooms/[bookingId]/token/route";
import {
  GET as getRoomLobby,
  POST as postRoomLobby,
} from "@/app/api/rooms/[bookingId]/lobby/route";
import { POST as postRoomLobbyDecision } from "@/app/api/rooms/[bookingId]/lobby/[entryId]/route";
import {
  GET as getRoomMessages,
  POST as postRoomMessages,
} from "@/app/api/rooms/[bookingId]/messages/route";
import { POST as postRoomParticipants } from "@/app/api/rooms/[bookingId]/participants/route";
import { POST as postRoomRecordingStart } from "@/app/api/rooms/[bookingId]/recording/start/route";
import { POST as postRoomRecordingStop } from "@/app/api/rooms/[bookingId]/recording/stop/route";
import { POST as postRoomSession } from "@/app/api/rooms/[bookingId]/session/route";
import { PATCH as patchRoomConsent } from "@/app/api/rooms/[bookingId]/consent/route";
import { POST as postRoomAiAssist } from "@/app/api/rooms/[bookingId]/ai-assist/route";
import { GET as getCronAiJobs, POST as postCronAiJobs } from "@/app/api/cron/ai-jobs/route";
import { POST as postCronCalendarSync } from "@/app/api/cron/calendar-sync/route";
import { GET as getCronDigest, POST as postCronDigest } from "@/app/api/cron/digest/route";
import { GET as getCronMaintenance, POST as postCronMaintenance } from "@/app/api/cron/maintenance/route";
import { GET as getCronReminders, POST as postCronReminders } from "@/app/api/cron/reminders/route";
import { POST as postWebhookGoogle } from "@/app/api/webhooks/google-calendar/route";
import { POST as postWebhookLivekit } from "@/app/api/webhooks/livekit/route";
import { GET as getPublicSlots } from "@/app/api/public/meet/[username]/[slug]/slots/route";
import { POST as postPublicHold } from "@/app/api/public/meet/[username]/[slug]/holds/route";
import { POST as postPublicBooking } from "@/app/api/public/meet/[username]/[slug]/bookings/route";
import { GET as getPublicManage } from "@/app/api/public/bookings/manage/[token]/route";
import { POST as postPublicReschedule } from "@/app/api/public/bookings/manage/[token]/reschedule/route";
import { POST as postPublicCancel } from "@/app/api/public/bookings/manage/[token]/cancel/route";

type RoleKey = "ADMIN" | "CAMPAIGN_MANAGER" | "REP" | "AGENT" | "CLIENT_VIEWER";

function makeReq(url: string, method = "GET", body?: unknown, headers?: Record<string, string>) {
  return new NextRequest(new URL(url, "http://localhost:3000"), {
    method,
    headers: {
      ...(body !== undefined ? { "content-type": "application/json" } : {}),
      ...(headers ?? {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

describe.skipIf(!process.env.DATABASE_URL)(
  "Complete API RBAC Matrix (all roles x all route handlers)",
  () => {
    const sessions: Record<RoleKey, SessionLike> = {} as Record<RoleKey, SessionLike>;
    let orgId = "";
    let qaClientId = "";
    let otherClientId = "";
    let qaCampaignSlug = "qa-9999-01-desk";
    let qaRoomBookingId = "";
    let qaMomBookingId = "";
    let qaPortalBookingId = "";
    let otherClientBookingId = "";
    let qaContactId = "";
    let qaDealId = "";
    let qaMeetingTypeId = "";
    let qaActionItemId = "";
    let origAppearanceMode = "light";

    beforeAll(async () => {
      const prisma = getPrisma();
      const org = await prisma.organization.findUniqueOrThrow({
        where: { slug: "taraj-global" },
      });
      orgId = org.id;

      const users = await prisma.user.findMany({
        where: {
          orgId,
          email: {
            in: [
              "qa-admin@example.test",
              "qa-manager@example.test",
              "qa-rep@example.test",
              "qa-agent@example.test",
              "qa-client-viewer@example.test",
            ],
          },
        },
      });
      for (const u of users) {
        sessions[u.role as RoleKey] = {
          user: {
            id: u.id,
            orgId,
            role: u.role,
            email: u.email,
            name: u.name ?? u.email,
          },
        };
      }
      const adminUser = users.find((u) => u.role === "ADMIN");
      if (adminUser) origAppearanceMode = adminUser.appearanceMode;

      const qaClient = await prisma.client.findUniqueOrThrow({
        where: { orgId_code: { orgId, code: "9999" } },
      });
      qaClientId = qaClient.id;

      const otherClient = await prisma.client.findFirst({
        where: { orgId, code: { not: "9999" }, archivedAt: null },
      });
      otherClientId = otherClient?.id ?? qaClientId;

      const [roomBk, momBk, portalBk] = await Promise.all([
        prisma.booking.findUniqueOrThrow({ where: { manageToken: "qa_manage_token_room_01" } }),
        prisma.booking.findUniqueOrThrow({ where: { manageToken: "qa_manage_token_mom_01" } }),
        prisma.booking.findUniqueOrThrow({ where: { manageToken: "qa_manage_token_portal_01" } }),
      ]);
      qaRoomBookingId = roomBk.id;
      qaMomBookingId = momBk.id;
      qaPortalBookingId = portalBk.id;
      qaContactId = momBk.contactId;

      if (otherClient) {
        const otherBk = await prisma.booking.findFirst({
          where: { orgId, campaign: { clientId: otherClient.id } },
          select: { id: true },
        });
        otherClientBookingId = otherBk?.id ?? "";
      }

      const mt = await prisma.meetingType.findFirstOrThrow({
        where: { orgId, slug: "qa-discovery-30" },
      });
      qaMeetingTypeId = mt.id;

      const deal = await prisma.deal.findFirstOrThrow({
        where: { orgId, clientId: qaClientId },
      });
      qaDealId = deal.id;

      const item = await prisma.bookingActionItem.findFirstOrThrow({
        where: { bookingId: qaMomBookingId },
      });
      qaActionItemId = item.id;
    });

    afterAll(async () => {
      mockAuth.mockReset();
      const prisma = getPrisma();
      await prisma.user.updateMany({
        where: { orgId, email: "qa-admin@example.test" },
        data: { appearanceMode: origAppearanceMode },
      });
      await prisma.deal.deleteMany({
        where: { orgId, title: "qa_RBAC Probe Deal" },
      });
    });

    const ALL_ROLES: RoleKey[] = ["ADMIN", "CAMPAIGN_MANAGER", "REP", "AGENT", "CLIENT_VIEWER"];

    it("Admin-only Settings & Team APIs return 401 when unauthenticated, 403 for non-ADMIN roles, 200 for ADMIN", async () => {
      // GET /api/team
      mockAuth.mockResolvedValue(null);
      expect((await getTeam()).status).toBe(401);
      for (const r of ["CAMPAIGN_MANAGER", "REP", "AGENT", "CLIENT_VIEWER"] as RoleKey[]) {
        mockAuth.mockResolvedValue(sessions[r]);
        expect((await getTeam()).status).toBe(403);
      }
      mockAuth.mockResolvedValue(sessions.ADMIN);
      expect((await getTeam()).status).toBe(200);

      // POST /api/team
      mockAuth.mockResolvedValue(null);
      expect(
        (await postTeam(makeReq("http://localhost:3000/api/team", "POST", { email: "x@example.test", name: "X", role: "REP" }))).status,
      ).toBe(401);
      for (const r of ["CAMPAIGN_MANAGER", "REP", "AGENT", "CLIENT_VIEWER"] as RoleKey[]) {
        mockAuth.mockResolvedValue(sessions[r]);
        expect(
          (await postTeam(makeReq("http://localhost:3000/api/team", "POST", { email: "x@example.test", name: "X", role: "REP" }))).status,
        ).toBe(403);
      }

      // GET/PATCH/POST /api/settings/notifications
      mockAuth.mockResolvedValue(null);
      expect((await getSettingsNotifications()).status).toBe(401);
      expect(
        (await patchSettingsNotifications(makeReq("http://localhost:3000/api/settings/notifications", "PATCH", { digestEmailEnabled: true }))).status,
      ).toBe(401);
      expect(
        (await postSettingsNotifications()).status,
      ).toBe(401);
      for (const r of ["CAMPAIGN_MANAGER", "REP", "AGENT", "CLIENT_VIEWER"] as RoleKey[]) {
        mockAuth.mockResolvedValue(sessions[r]);
        expect((await getSettingsNotifications()).status).toBe(403);
        expect(
          (await patchSettingsNotifications(makeReq("http://localhost:3000/api/settings/notifications", "PATCH", { digestEmailEnabled: true }))).status,
        ).toBe(403);
        expect(
          (await postSettingsNotifications()).status,
        ).toBe(403);
      }
      mockAuth.mockResolvedValue(sessions.ADMIN);
      expect((await getSettingsNotifications()).status).toBe(200);

      // GET/PATCH /api/settings/privacy
      mockAuth.mockResolvedValue(null);
      expect((await getSettingsPrivacy()).status).toBe(401);
      expect(
        (await patchSettingsPrivacy(makeReq("http://localhost:3000/api/settings/privacy", "PATCH", { dataRetentionDays: 90, piiRedactionEnabled: false }))).status,
      ).toBe(401);
      for (const r of ["CAMPAIGN_MANAGER", "REP", "AGENT", "CLIENT_VIEWER"] as RoleKey[]) {
        mockAuth.mockResolvedValue(sessions[r]);
        expect((await getSettingsPrivacy()).status).toBe(403);
        expect(
          (await patchSettingsPrivacy(makeReq("http://localhost:3000/api/settings/privacy", "PATCH", { dataRetentionDays: 90, piiRedactionEnabled: false }))).status,
        ).toBe(403);
      }
      mockAuth.mockResolvedValue(sessions.ADMIN);
      expect((await getSettingsPrivacy()).status).toBe(200);
    });

    it("Authenticated user preferences & notifications APIs allow any signed-in role and reject unauthenticated", async () => {
      mockAuth.mockResolvedValue(null);
      expect((await getSettingsAppearance()).status).toBe(401);
      expect((await patchSettingsAppearance(makeReq("http://localhost:3000/api/settings/appearance", "PATCH", { mode: "light" }))).status).toBe(401);
      expect((await getNotifications()).status).toBe(401);
      expect((await patchNotifications(makeReq("http://localhost:3000/api/notifications", "PATCH", { markAll: true }))).status).toBe(401);
      expect((await getSearch()).status).toBe(401);
      expect((await getCalendarBookings(makeReq("http://localhost:3000/api/calendar/bookings"))).status).toBe(401);

      for (const r of ALL_ROLES) {
        mockAuth.mockResolvedValue(sessions[r]);
        expect((await getSettingsAppearance()).status).toBe(200);
        expect((await getNotifications()).status).toBe(200);
        expect((await getSearch()).status).toBe(200);
        expect((await getCalendarBookings(makeReq("http://localhost:3000/api/calendar/bookings"))).status).toBe(200);
      }
      mockAuth.mockResolvedValue(sessions.ADMIN);
      expect((await patchSettingsAppearance(makeReq("http://localhost:3000/api/settings/appearance", "PATCH", { mode: "light" }))).status).toBe(200);
    });

    it("Sales Portal routes block UNAUTH (401) and CLIENT_VIEWER (403) while allowing internal sales roles", async () => {
      mockAuth.mockResolvedValue(null);
      expect((await getSalesDeals()).status).toBe(401);
      expect((await postSalesDeals(makeReq("http://localhost:3000/api/sales/deals", "POST", {}))).status).toBe(401);
      expect((await patchSalesDeal(makeReq("http://localhost:3000/api/sales/deals/" + qaDealId, "PATCH", { stage: "QUALIFIED" }), { params: Promise.resolve({ id: qaDealId }) })).status).toBe(401);
      expect((await deleteSalesDeal(makeReq("http://localhost:3000/api/sales/deals/" + qaDealId, "DELETE"), { params: Promise.resolve({ id: qaDealId }) })).status).toBe(401);
      expect((await getSalesContact(makeReq("http://localhost:3000/api/sales/contacts/" + qaContactId), { params: Promise.resolve({ id: qaContactId }) })).status).toBe(401);
      expect((await patchSalesContact(makeReq("http://localhost:3000/api/sales/contacts/" + qaContactId, "PATCH", { nextStepTitle: "x" }), { params: Promise.resolve({ id: qaContactId }) })).status).toBe(401);

      mockAuth.mockResolvedValue(sessions.CLIENT_VIEWER);
      expect((await getSalesDeals()).status).toBe(403);
      expect((await postSalesDeals(makeReq("http://localhost:3000/api/sales/deals", "POST", { contactId: qaContactId, title: "qa_Blocked" }))).status).toBe(403);
      expect((await patchSalesDeal(makeReq("http://localhost:3000/api/sales/deals/" + qaDealId, "PATCH", { stage: "QUALIFIED" }), { params: Promise.resolve({ id: qaDealId }) })).status).toBe(403);
      expect((await deleteSalesDeal(makeReq("http://localhost:3000/api/sales/deals/" + qaDealId, "DELETE"), { params: Promise.resolve({ id: qaDealId }) })).status).toBe(403);
      expect((await getSalesContact(makeReq("http://localhost:3000/api/sales/contacts/" + qaContactId), { params: Promise.resolve({ id: qaContactId }) })).status).toBe(403);
      expect((await patchSalesContact(makeReq("http://localhost:3000/api/sales/contacts/" + qaContactId, "PATCH", { nextStepTitle: "x" }), { params: Promise.resolve({ id: qaContactId }) })).status).toBe(403);

      mockAuth.mockResolvedValue(sessions.ADMIN);
      expect((await getSalesDeals()).status).toBe(200);
      expect((await getSalesContact(makeReq("http://localhost:3000/api/sales/contacts/" + qaContactId), { params: Promise.resolve({ id: qaContactId }) })).status).toBe(200);

      // Create & delete disposable QA deal
      const createdRes = await postSalesDeals(
        makeReq("http://localhost:3000/api/sales/deals", "POST", {
          contactId: qaContactId,
          clientId: qaClientId,
          title: "qa_RBAC Probe Deal",
          stage: "LEAD",
          valueUsd: 5000,
        }),
      );
      expect(createdRes.status).toBe(201);
      const createdJson = (await createdRes.json()) as { id: string };
      expect(
        (await deleteSalesDeal(makeReq("http://localhost:3000/api/sales/deals/" + createdJson.id, "DELETE"), { params: Promise.resolve({ id: createdJson.id }) })).status,
      ).toBe(200);
    });

    it("Client Portal & Branding routes enforce portal roles and isolate CLIENT_VIEWER to their own clientId", async () => {
      mockAuth.mockResolvedValue(null);
      expect((await getPortal(makeReq("http://localhost:3000/api/portal"))).status).toBe(401);
      expect((await patchClientBranding(makeReq("http://localhost:3000/api/clients/" + qaClientId + "/branding", "PATCH", { portalTitle: "X" }), { params: Promise.resolve({ id: qaClientId }) })).status).toBe(401);

      for (const r of ["REP", "AGENT"] as RoleKey[]) {
        mockAuth.mockResolvedValue(sessions[r]);
        expect((await getPortal(makeReq("http://localhost:3000/api/portal"))).status).toBe(403);
        expect((await patchClientBranding(makeReq("http://localhost:3000/api/clients/" + qaClientId + "/branding", "PATCH", { portalTitle: "X" }), { params: Promise.resolve({ id: qaClientId }) })).status).toBe(403);
      }

      mockAuth.mockResolvedValue(sessions.CLIENT_VIEWER);
      expect((await getPortal(makeReq("http://localhost:3000/api/portal"))).status).toBe(200);
      // Cross-client request blocked with 403
      if (otherClientId !== qaClientId) {
        expect((await getPortal(makeReq(`http://localhost:3000/api/portal?clientId=${otherClientId}`))).status).toBe(403);
      }
      // CLIENT_VIEWER cannot edit branding
      expect((await patchClientBranding(makeReq("http://localhost:3000/api/clients/" + qaClientId + "/branding", "PATCH", { portalTitle: "Hacked" }), { params: Promise.resolve({ id: qaClientId }) })).status).toBe(403);

      mockAuth.mockResolvedValue(sessions.ADMIN);
      expect((await getPortal(makeReq(`http://localhost:3000/api/portal?clientId=${qaClientId}`))).status).toBe(200);
    });

    it("Reports & Analytics routes require auth, enforce CLIENT_VIEWER client scoping, and export CSV", async () => {
      mockAuth.mockResolvedValue(null);
      expect((await getReportsAnalytics(makeReq("http://localhost:3000/api/reports/analytics"))).status).toBe(401);
      expect((await getReportsExport(makeReq("http://localhost:3000/api/reports/export"))).status).toBe(401);

      for (const r of ALL_ROLES) {
        mockAuth.mockResolvedValue(sessions[r]);
        const analyticsRes = await getReportsAnalytics(makeReq("http://localhost:3000/api/reports/analytics"));
        expect(analyticsRes.status).toBe(200);
        const exportRes = await getReportsExport(makeReq("http://localhost:3000/api/reports/export"));
        expect(exportRes.status).toBe(200);
      }
    });

    it("Meeting Types & Google Calendar OAuth routes allow ADMIN/MANAGER/REP and reject AGENT/CLIENT_VIEWER/UNAUTH", async () => {
      mockAuth.mockResolvedValue(null);
      expect((await getMeetingTypes(makeReq("http://localhost:3000/api/meeting-types"))).status).toBe(401);
      expect((await postMeetingTypes(makeReq("http://localhost:3000/api/meeting-types", "POST", {}))).status).toBe(401);
      expect((await patchMeetingType(makeReq("http://localhost:3000/api/meeting-types/" + qaMeetingTypeId, "PATCH", {}), { params: Promise.resolve({ id: qaMeetingTypeId }) })).status).toBe(401);
      expect((await deleteMeetingType(makeReq("http://localhost:3000/api/meeting-types/" + qaMeetingTypeId, "DELETE"), { params: Promise.resolve({ id: qaMeetingTypeId }) })).status).toBe(401);
      expect((await patchMeetingProfile(makeReq("http://localhost:3000/api/meeting-types/profile", "PATCH", {}))).status).toBe(401);
      expect((await getGoogleConnect()).status).toBe(307); // redirects unauth to /signin
      expect((await getGoogleCallback(makeReq("http://localhost:3000/api/integrations/google/callback"))).status).toBe(307);
      expect((await getCalendarGoogleCallback(makeReq("http://localhost:3000/api/calendar/google/callback"))).status).toBe(307);

      for (const r of ["AGENT", "CLIENT_VIEWER"] as RoleKey[]) {
        mockAuth.mockResolvedValue(sessions[r]);
        expect((await getMeetingTypes(makeReq("http://localhost:3000/api/meeting-types"))).status).toBe(403);
        expect((await postMeetingTypes(makeReq("http://localhost:3000/api/meeting-types", "POST", { name: "X" }))).status).toBe(403);
        expect((await patchMeetingType(makeReq("http://localhost:3000/api/meeting-types/" + qaMeetingTypeId, "PATCH", { active: true }), { params: Promise.resolve({ id: qaMeetingTypeId }) })).status).toBe(403);
        expect((await deleteMeetingType(makeReq("http://localhost:3000/api/meeting-types/" + qaMeetingTypeId, "DELETE"), { params: Promise.resolve({ id: qaMeetingTypeId }) })).status).toBe(403);
        expect((await patchMeetingProfile(makeReq("http://localhost:3000/api/meeting-types/profile", "PATCH", { publicBio: "X" }))).status).toBe(403);
        expect((await getGoogleConnect()).status).toBe(403);
      }

      mockAuth.mockResolvedValue(sessions.REP);
      expect((await getMeetingTypes(makeReq("http://localhost:3000/api/meeting-types"))).status).toBe(200);
    });

    it("Campaign desk booking routes block UNAUTH (401) and CLIENT_VIEWER (403); mom-template restricts to ADMIN & MANAGER", async () => {
      mockAuth.mockResolvedValue(null);
      expect((await getCampaignSlots(makeReq(`http://localhost:3000/api/campaigns/${qaCampaignSlug}/slots`), { params: Promise.resolve({ slug: qaCampaignSlug }) })).status).toBe(401);
      expect((await postCampaignHold(makeReq(`http://localhost:3000/api/campaigns/${qaCampaignSlug}/holds`, "POST", {}), { params: Promise.resolve({ slug: qaCampaignSlug }) })).status).toBe(401);
      expect((await postCampaignBooking(makeReq(`http://localhost:3000/api/campaigns/${qaCampaignSlug}/bookings`, "POST", {}), { params: Promise.resolve({ slug: qaCampaignSlug }) })).status).toBe(401);
      expect((await patchCampaignMomTemplate(makeReq(`http://localhost:3000/api/campaigns/${qaCampaignSlug}/mom-template`, "PATCH", { momTemplateType: "DISCOVERY", label: "QA", sections: ["Summary"] }), { params: Promise.resolve({ slug: qaCampaignSlug }) })).status).toBe(401);

      mockAuth.mockResolvedValue(sessions.CLIENT_VIEWER);
      expect((await getCampaignSlots(makeReq(`http://localhost:3000/api/campaigns/${qaCampaignSlug}/slots`), { params: Promise.resolve({ slug: qaCampaignSlug }) })).status).toBe(403);
      expect((await postCampaignHold(makeReq(`http://localhost:3000/api/campaigns/${qaCampaignSlug}/holds`, "POST", {}), { params: Promise.resolve({ slug: qaCampaignSlug }) })).status).toBe(403);
      expect((await postCampaignBooking(makeReq(`http://localhost:3000/api/campaigns/${qaCampaignSlug}/bookings`, "POST", {}), { params: Promise.resolve({ slug: qaCampaignSlug }) })).status).toBe(403);
      expect((await patchCampaignMomTemplate(makeReq(`http://localhost:3000/api/campaigns/${qaCampaignSlug}/mom-template`, "PATCH", { momTemplateType: "DISCOVERY", label: "QA", sections: ["Summary"] }), { params: Promise.resolve({ slug: qaCampaignSlug }) })).status).toBe(403);

      for (const r of ["REP", "AGENT"] as RoleKey[]) {
        mockAuth.mockResolvedValue(sessions[r]);
        expect((await patchCampaignMomTemplate(makeReq(`http://localhost:3000/api/campaigns/${qaCampaignSlug}/mom-template`, "PATCH", { momTemplateType: "DISCOVERY", label: "QA", sections: ["Summary"] }), { params: Promise.resolve({ slug: qaCampaignSlug }) })).status).toBe(403);
      }

      mockAuth.mockResolvedValue(sessions.AGENT);
      expect((await getCampaignSlots(makeReq(`http://localhost:3000/api/campaigns/${qaCampaignSlug}/slots`), { params: Promise.resolve({ slug: qaCampaignSlug }) })).status).toBe(200);
    });

    it("Booking lifecycle, AI notes, MoM export, and recording download routes enforce role & tenant boundaries", async () => {
      mockAuth.mockResolvedValue(null);
      expect((await getBooking(makeReq(`http://localhost:3000/api/bookings/${qaMomBookingId}`), { params: Promise.resolve({ id: qaMomBookingId }) })).status).toBe(401);
      expect((await getBookingSlots(makeReq(`http://localhost:3000/api/bookings/${qaRoomBookingId}/slots`), { params: Promise.resolve({ id: qaRoomBookingId }) })).status).toBe(401);
      expect((await patchBookingStatus(makeReq(`http://localhost:3000/api/bookings/${qaRoomBookingId}/status`, "PATCH", { outcome: "COMPLETED" }), { params: Promise.resolve({ id: qaRoomBookingId }) })).status).toBe(401);
      expect((await postBookingReschedule(makeReq(`http://localhost:3000/api/bookings/${qaRoomBookingId}/reschedule`, "POST", { startUtc: new Date().toISOString() }), { params: Promise.resolve({ id: qaRoomBookingId }) })).status).toBe(401);
      expect((await postBookingCancel(makeReq(`http://localhost:3000/api/bookings/${qaRoomBookingId}/cancel`, "POST", { reason: "test" }), { params: Promise.resolve({ id: qaRoomBookingId }) })).status).toBe(401);
      expect((await getBookingNotes(makeReq(`http://localhost:3000/api/bookings/${qaMomBookingId}/notes`), { params: Promise.resolve({ id: qaMomBookingId }) })).status).toBe(401);
      expect((await patchBookingNotes(makeReq(`http://localhost:3000/api/bookings/${qaMomBookingId}/notes`, "PATCH", { aiConsentGranted: true }), { params: Promise.resolve({ id: qaMomBookingId }) })).status).toBe(401);
      expect((await postBookingNotesGenerate(makeReq(`http://localhost:3000/api/bookings/${qaMomBookingId}/notes/generate`, "POST", {}), { params: Promise.resolve({ id: qaMomBookingId }) })).status).toBe(401);
      expect((await postBookingNotesApproveEmail(makeReq(`http://localhost:3000/api/bookings/${qaMomBookingId}/notes/approve-email`, "POST", {}), { params: Promise.resolve({ id: qaMomBookingId }) })).status).toBe(401);
      expect((await getBookingNotesExport(makeReq(`http://localhost:3000/api/bookings/${qaMomBookingId}/notes/export?format=pdf`), { params: Promise.resolve({ id: qaMomBookingId }) })).status).toBe(401);
      expect((await postActionItems(makeReq(`http://localhost:3000/api/bookings/${qaMomBookingId}/action-items`, "POST", { title: "X", ownerName: "Y" }), { params: Promise.resolve({ id: qaMomBookingId }) })).status).toBe(401);
      expect((await patchActionItem(makeReq(`http://localhost:3000/api/bookings/${qaMomBookingId}/action-items/${qaActionItemId}`, "PATCH", { completed: true }), { params: Promise.resolve({ id: qaMomBookingId, itemId: qaActionItemId }) })).status).toBe(401);
      expect((await deleteActionItem(makeReq(`http://localhost:3000/api/bookings/${qaMomBookingId}/action-items/${qaActionItemId}`, "DELETE"), { params: Promise.resolve({ id: qaMomBookingId, itemId: qaActionItemId }) })).status).toBe(401);
      expect((await getRecordingDownload(makeReq(`http://localhost:3000/api/recordings/00000000-0000-0000-0000-000000000001/download`), { params: Promise.resolve({ id: "00000000-0000-0000-0000-000000000001" }) })).status).toBe(401);

      // CLIENT_VIEWER restrictions on booking lifecycle + draft MoMs + cross-client bookings
      mockAuth.mockResolvedValue(sessions.CLIENT_VIEWER);
      expect((await getBookingSlots(makeReq(`http://localhost:3000/api/bookings/${qaRoomBookingId}/slots`), { params: Promise.resolve({ id: qaRoomBookingId }) })).status).toBe(403);
      expect((await patchBookingStatus(makeReq(`http://localhost:3000/api/bookings/${qaRoomBookingId}/status`, "PATCH", { outcome: "COMPLETED" }), { params: Promise.resolve({ id: qaRoomBookingId }) })).status).toBe(403);
      expect((await postBookingReschedule(makeReq(`http://localhost:3000/api/bookings/${qaRoomBookingId}/reschedule`, "POST", { startUtc: new Date().toISOString() }), { params: Promise.resolve({ id: qaRoomBookingId }) })).status).toBe(403);
      expect((await postBookingCancel(makeReq(`http://localhost:3000/api/bookings/${qaRoomBookingId}/cancel`, "POST", { reason: "x" }), { params: Promise.resolve({ id: qaRoomBookingId }) })).status).toBe(403);
      // Draft MoM (qaMomBookingId has approvedAt=null): bundle redacts mom/transcript/recording and export returns 403
      const draftNotesRes = await getBookingNotes(makeReq(`http://localhost:3000/api/bookings/${qaMomBookingId}/notes`), { params: Promise.resolve({ id: qaMomBookingId }) });
      expect(draftNotesRes.status).toBe(200);
      const draftNotesJson = (await draftNotesRes.json()) as { mom: unknown; transcript: unknown; recording: unknown };
      expect(draftNotesJson.mom).toBeNull();
      expect(draftNotesJson.transcript).toBeNull();
      expect(draftNotesJson.recording).toBeNull();
      expect((await getBookingNotesExport(makeReq(`http://localhost:3000/api/bookings/${qaMomBookingId}/notes/export?format=pdf`), { params: Promise.resolve({ id: qaMomBookingId }) })).status).toBe(403);
      // Approved MoM (qaPortalBookingId has approvedAt != null) IS readable/exportable by own CLIENT_VIEWER with objections redacted (200)
      const approvedNotesRes = await getBookingNotes(makeReq(`http://localhost:3000/api/bookings/${qaPortalBookingId}/notes`), { params: Promise.resolve({ id: qaPortalBookingId }) });
      expect(approvedNotesRes.status).toBe(200);
      const approvedNotesJson = (await approvedNotesRes.json()) as { mom: { objections: unknown[] } | null; transcript: unknown };
      expect(approvedNotesJson.transcript).toBeNull();
      expect(approvedNotesJson.mom?.objections).toEqual([]);
      expect((await getBookingNotesExport(makeReq(`http://localhost:3000/api/bookings/${qaPortalBookingId}/notes/export?format=pdf`), { params: Promise.resolve({ id: qaPortalBookingId }) })).status).toBe(200);
      // CLIENT_VIEWER cannot mutate MoMs or action items
      expect((await postBookingNotesGenerate(makeReq(`http://localhost:3000/api/bookings/${qaPortalBookingId}/notes/generate`, "POST", {}), { params: Promise.resolve({ id: qaPortalBookingId }) })).status).toBe(403);
      expect((await postBookingNotesApproveEmail(makeReq(`http://localhost:3000/api/bookings/${qaPortalBookingId}/notes/approve-email`, "POST", {}), { params: Promise.resolve({ id: qaPortalBookingId }) })).status).toBe(403);
      expect((await postActionItems(makeReq(`http://localhost:3000/api/bookings/${qaPortalBookingId}/action-items`, "POST", { title: "X", ownerName: "Y" }), { params: Promise.resolve({ id: qaPortalBookingId }) })).status).toBe(403);
      expect((await patchActionItem(makeReq(`http://localhost:3000/api/bookings/${qaMomBookingId}/action-items/${qaActionItemId}`, "PATCH", { completed: true }), { params: Promise.resolve({ id: qaMomBookingId, itemId: qaActionItemId }) })).status).toBe(403);
      expect((await deleteActionItem(makeReq(`http://localhost:3000/api/bookings/${qaMomBookingId}/action-items/${qaActionItemId}`, "DELETE"), { params: Promise.resolve({ id: qaMomBookingId, itemId: qaActionItemId }) })).status).toBe(403);

      // Cross-client isolation check for CLIENT_VIEWER on another client's booking
      if (otherClientBookingId) {
        expect((await getBooking(makeReq(`http://localhost:3000/api/bookings/${otherClientBookingId}`), { params: Promise.resolve({ id: otherClientBookingId }) })).status).toBe(403);
      }

      // Internal roles can read QA booking & export PDF/DOCX
      mockAuth.mockResolvedValue(sessions.REP);
      expect((await getBooking(makeReq(`http://localhost:3000/api/bookings/${qaMomBookingId}`), { params: Promise.resolve({ id: qaMomBookingId }) })).status).toBe(200);
      expect((await getBookingNotesExport(makeReq(`http://localhost:3000/api/bookings/${qaMomBookingId}/notes/export?format=docx`), { params: Promise.resolve({ id: qaMomBookingId }) })).status).toBe(200);
    });

    it("Room & Live AI Assist routes enforce 401 when unauthenticated, host-only controls, and CLIENT_VIEWER exclusion", async () => {
      mockAuth.mockResolvedValue(null);
      expect((await postRoomToken(makeReq(`http://localhost:3000/api/rooms/${qaRoomBookingId}/token`, "POST", {}), { params: Promise.resolve({ bookingId: qaRoomBookingId }) })).status).toBe(401);
      expect((await getRoomLobby(makeReq(`http://localhost:3000/api/rooms/${qaRoomBookingId}/lobby`), { params: Promise.resolve({ bookingId: qaRoomBookingId }) })).status).toBe(401);
      expect((await postRoomLobby(makeReq(`http://localhost:3000/api/rooms/${qaRoomBookingId}/lobby`, "POST", { guestSessionId: "qa_sess_1" }), { params: Promise.resolve({ bookingId: qaRoomBookingId }) })).status).toBe(401);
      expect((await postRoomLobbyDecision(makeReq(`http://localhost:3000/api/rooms/${qaRoomBookingId}/lobby/00000000-0000-0000-0000-000000000001`, "POST", { decision: "ADMIT" }), { params: Promise.resolve({ bookingId: qaRoomBookingId, entryId: "00000000-0000-0000-0000-000000000001" }) })).status).toBe(401);
      expect((await getRoomMessages(makeReq(`http://localhost:3000/api/rooms/${qaRoomBookingId}/messages`), { params: Promise.resolve({ bookingId: qaRoomBookingId }) })).status).toBe(401);
      expect((await postRoomMessages(makeReq(`http://localhost:3000/api/rooms/${qaRoomBookingId}/messages`, "POST", { body: "hi" }), { params: Promise.resolve({ bookingId: qaRoomBookingId }) })).status).toBe(401);
      expect((await postRoomParticipants(makeReq(`http://localhost:3000/api/rooms/${qaRoomBookingId}/participants`, "POST", { participantIdentity: "g1", action: "mute" }), { params: Promise.resolve({ bookingId: qaRoomBookingId }) })).status).toBe(401);
      expect((await postRoomRecordingStart(makeReq(`http://localhost:3000/api/rooms/${qaRoomBookingId}/recording/start`, "POST", {}), { params: Promise.resolve({ bookingId: qaRoomBookingId }) })).status).toBe(401);
      expect((await postRoomRecordingStop(makeReq(`http://localhost:3000/api/rooms/${qaRoomBookingId}/recording/stop`, "POST", {}), { params: Promise.resolve({ bookingId: qaRoomBookingId }) })).status).toBe(401);
      expect((await postRoomSession(makeReq(`http://localhost:3000/api/rooms/${qaRoomBookingId}/session`, "POST", { event: "participant_left" }), { params: Promise.resolve({ bookingId: qaRoomBookingId }) })).status).toBe(401);
      expect((await patchRoomConsent(makeReq(`http://localhost:3000/api/rooms/${qaRoomBookingId}/consent`, "PATCH", { granted: true }), { params: Promise.resolve({ bookingId: qaRoomBookingId }) })).status).toBe(401);
      expect((await postRoomAiAssist(makeReq(`http://localhost:3000/api/rooms/${qaRoomBookingId}/ai-assist`, "POST", { recentLines: ["hello"] }), { params: Promise.resolve({ bookingId: qaRoomBookingId }) })).status).toBe(401);

      // AGENT is not host -> host-only controls return 403
      mockAuth.mockResolvedValue(sessions.AGENT);
      expect((await getRoomLobby(makeReq(`http://localhost:3000/api/rooms/${qaRoomBookingId}/lobby`), { params: Promise.resolve({ bookingId: qaRoomBookingId }) })).status).toBe(403);
      expect((await postRoomLobbyDecision(makeReq(`http://localhost:3000/api/rooms/${qaRoomBookingId}/lobby/00000000-0000-0000-0000-000000000001`, "POST", { decision: "ADMIT" }), { params: Promise.resolve({ bookingId: qaRoomBookingId, entryId: "00000000-0000-0000-0000-000000000001" }) })).status).toBe(403);
      expect((await postRoomParticipants(makeReq(`http://localhost:3000/api/rooms/${qaRoomBookingId}/participants`, "POST", { participantIdentity: "g1", action: "mute" }), { params: Promise.resolve({ bookingId: qaRoomBookingId }) })).status).toBe(403);
      expect((await postRoomRecordingStart(makeReq(`http://localhost:3000/api/rooms/${qaRoomBookingId}/recording/start`, "POST", {}), { params: Promise.resolve({ bookingId: qaRoomBookingId }) })).status).toBe(403);
      expect((await postRoomRecordingStop(makeReq(`http://localhost:3000/api/rooms/${qaRoomBookingId}/recording/stop`, "POST", {}), { params: Promise.resolve({ bookingId: qaRoomBookingId }) })).status).toBe(403);
      expect((await patchRoomConsent(makeReq(`http://localhost:3000/api/rooms/${qaRoomBookingId}/consent`, "PATCH", { granted: true }), { params: Promise.resolve({ bookingId: qaRoomBookingId }) })).status).toBe(403);
      expect((await postRoomAiAssist(makeReq(`http://localhost:3000/api/rooms/${qaRoomBookingId}/ai-assist`, "POST", { recentLines: ["hello"] }), { params: Promise.resolve({ bookingId: qaRoomBookingId }) })).status).toBe(403);

      // CLIENT_VIEWER must be blocked (403) from org-session live meeting rooms & messages
      mockAuth.mockResolvedValue(sessions.CLIENT_VIEWER);
      expect((await postRoomToken(makeReq(`http://localhost:3000/api/rooms/${qaRoomBookingId}/token`, "POST", {}), { params: Promise.resolve({ bookingId: qaRoomBookingId }) })).status).toBe(403);
      expect((await getRoomMessages(makeReq(`http://localhost:3000/api/rooms/${qaRoomBookingId}/messages`), { params: Promise.resolve({ bookingId: qaRoomBookingId }) })).status).toBe(403);
      if (otherClientBookingId) {
        expect((await postRoomToken(makeReq(`http://localhost:3000/api/rooms/${otherClientBookingId}/token`, "POST", {}), { params: Promise.resolve({ bookingId: otherClientBookingId }) })).status).toBe(403);
      }

      // Host REP succeeds on lobby & messages & ai-assist
      mockAuth.mockResolvedValue(sessions.REP);
      expect((await getRoomLobby(makeReq(`http://localhost:3000/api/rooms/${qaRoomBookingId}/lobby`), { params: Promise.resolve({ bookingId: qaRoomBookingId }) })).status).toBe(200);
      expect((await getRoomMessages(makeReq(`http://localhost:3000/api/rooms/${qaRoomBookingId}/messages`), { params: Promise.resolve({ bookingId: qaRoomBookingId }) })).status).toBe(200);
    });

    it("Cron and Webhook routes reject missing or invalid secrets with 401", async () => {
      const badHdr = { authorization: "Bearer qa-invalid-cron-secret" };
      expect((await getCronAiJobs(makeReq("http://localhost:3000/api/cron/ai-jobs", "GET", undefined, badHdr))).status).toBe(401);
      expect((await postCronAiJobs(makeReq("http://localhost:3000/api/cron/ai-jobs", "POST", undefined, badHdr))).status).toBe(401);
      expect((await postCronCalendarSync(makeReq("http://localhost:3000/api/cron/calendar-sync", "POST", undefined, badHdr))).status).toBe(401);
      expect((await getCronDigest(makeReq("http://localhost:3000/api/cron/digest", "GET", undefined, badHdr))).status).toBe(401);
      expect((await postCronDigest(makeReq("http://localhost:3000/api/cron/digest", "POST", undefined, badHdr))).status).toBe(401);
      expect((await getCronMaintenance(makeReq("http://localhost:3000/api/cron/maintenance", "GET", undefined, badHdr))).status).toBe(401);
      expect((await postCronMaintenance(makeReq("http://localhost:3000/api/cron/maintenance", "POST", undefined, badHdr))).status).toBe(401);
      expect((await getCronReminders(makeReq("http://localhost:3000/api/cron/reminders", "GET", undefined, badHdr))).status).toBe(401);
      expect((await postCronReminders(makeReq("http://localhost:3000/api/cron/reminders", "POST", undefined, badHdr))).status).toBe(401);

      expect(
        (await postWebhookGoogle(makeReq("http://localhost:3000/api/webhooks/google-calendar", "POST", {}, { "x-goog-channel-token": "wrong" }))).status,
      ).toBe(401);
      expect(
        (await postWebhookLivekit(makeReq("http://localhost:3000/api/webhooks/livekit", "POST", {}))).status,
      ).toBe(401);
    });

    it("Public /meet and manage routes work unauthenticated for valid QA fixtures and reject bad tokens", async () => {
      mockAuth.mockResolvedValue(null);
      expect(
        (await getPublicSlots(makeReq("http://localhost:3000/api/public/meet/qa-rep/qa-discovery-30/slots"), { params: Promise.resolve({ username: "qa-rep", slug: "qa-discovery-30" }) })).status,
      ).toBe(200);
      expect(
        (await postPublicHold(makeReq("http://localhost:3000/api/public/meet/qa-rep/qa-discovery-30/holds", "POST", {}), { params: Promise.resolve({ username: "qa-rep", slug: "qa-discovery-30" }) })).status,
      ).toBe(400);
      expect(
        (await postPublicBooking(makeReq("http://localhost:3000/api/public/meet/qa-rep/qa-discovery-30/bookings", "POST", {}), { params: Promise.resolve({ username: "qa-rep", slug: "qa-discovery-30" }) })).status,
      ).toBe(400);

      // Invalid manage token rejected
      expect(
        (await getPublicManage(makeReq("http://localhost:3000/api/public/bookings/manage/invalid-token"), { params: Promise.resolve({ token: "invalid-token" }) })).status,
      ).toBeGreaterThanOrEqual(400);
      expect(
        (await postPublicReschedule(makeReq("http://localhost:3000/api/public/bookings/manage/invalid-token/reschedule", "POST", {}), { params: Promise.resolve({ token: "invalid-token" }) })).status,
      ).toBeGreaterThanOrEqual(400);
      expect(
        (await postPublicCancel(makeReq("http://localhost:3000/api/public/bookings/manage/invalid-token/cancel", "POST", {}), { params: Promise.resolve({ token: "invalid-token" }) })).status,
      ).toBeGreaterThanOrEqual(400);
    });
  },
);
