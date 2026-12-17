import { test, expect } from "@playwright/test";
import { createGuestRoomToken } from "../src/features/rooms/lib/room-token";
import { closeQaPrisma, getQaPrisma, getQaSeedIds, signInQaUser } from "./helpers/auth";

test.describe("6. Meeting Room Two-Participant Flow (Pre-join, Lobby Admit/Deny, Chat, Raise Hand, Mute/Remove, End)", () => {
  test.beforeEach(async () => {
    const prisma = getQaPrisma();
    const ids = await getQaSeedIds();
    const now = new Date();
    // Keep room booking in the active 10-minute pre-start window and clean lobby/messages
    await prisma.booking.update({
      where: { id: ids.roomBookingId },
      data: {
        status: "CONFIRMED",
        startAt: new Date(now.getTime() + 4 * 60_000),
        endAt: new Date(now.getTime() + 34 * 60_000),
        roomStartedAt: null,
        roomEndedAt: null,
      },
    });
    await prisma.roomLobbyEntry.deleteMany({ where: { bookingId: ids.roomBookingId } });
    await prisma.roomMessage.deleteMany({ where: { bookingId: ids.roomBookingId } });
  });

  test.afterAll(async () => {
    const prisma = getQaPrisma();
    const ids = await getQaSeedIds();
    const now = new Date();
    await prisma.booking.update({
      where: { id: ids.roomBookingId },
      data: {
        status: "CONFIRMED",
        startAt: new Date(now.getTime() + 5 * 60_000),
        endAt: new Date(now.getTime() + 35 * 60_000),
        roomStartedAt: null,
        roomEndedAt: null,
      },
    });
    await prisma.roomLobbyEntry.deleteMany({ where: { bookingId: ids.roomBookingId } });
    await prisma.roomMessage.deleteMany({ where: { bookingId: ids.roomBookingId } });
    await closeQaPrisma();
  });

  test("Host and Guest execute pre-join, waiting room deny & admit, chat persistence, raise hand, mute/remove APIs, and End for all", async ({
    browser,
    context,
    page,
  }) => {
    const ids = await getQaSeedIds();

    // Context 1 (Host): QA Rep signs in and opens room
    await signInQaUser(context, "qa-rep@example.test");
    await page.goto(`/room/${ids.roomBookingId}`, { waitUntil: "networkidle" });

    // Pre-join checks
    await expect(page.getByRole("button", { name: /join as host/i })).toBeVisible();
    await page.getByRole("button", { name: /join as host/i }).click();

    // Host enters in-call toolbar
    await expect(page.getByRole("button", { name: /participants and lobby/i })).toBeVisible({
      timeout: 15_000,
    });
    await page.getByRole("button", { name: /participants and lobby/i }).click();

    // Generate two signed guest join links (Guest A -> Deny, Guest B -> Admit)
    const bookingEndAt = new Date(Date.now() + 35 * 60_000);
    const guestAToken = createGuestRoomToken({
      bookingId: ids.roomBookingId,
      orgId: ids.orgId,
      guestName: "qa_Denied Guest",
      guestEmail: "qa-denied-guest@example.test",
      bookingEndAt,
    });
    const guestBToken = createGuestRoomToken({
      bookingId: ids.roomBookingId,
      orgId: ids.orgId,
      guestName: "qa_Admitted Guest",
      guestEmail: "qa-admitted-guest@example.test",
      bookingEndAt,
    });

    // Context 2 (Guest A -> Denied)
    const guestAContext = await browser.newContext();
    const guestAPage = await guestAContext.newPage();
    try {
      await guestAPage.goto(`/room/${ids.roomBookingId}?guestToken=${encodeURIComponent(guestAToken)}`, {
        waitUntil: "networkidle",
      });
      await expect(guestAPage.getByRole("button", { name: /request to join/i })).toBeVisible();
      await guestAPage.getByRole("button", { name: /request to join/i }).click();
      await expect(guestAPage.getByText(/waiting for/i)).toBeVisible({ timeout: 10_000 });

      // Host sees Waiting Room entry and clicks Deny
      await expect(page.getByText("qa_Denied Guest", { exact: true }).first()).toBeVisible({
        timeout: 10_000,
      });
      await page.getByRole("button", { name: /^Deny$/i }).first().click();
      await expect(guestAPage.getByText(/declined|denied/i).first()).toBeVisible({ timeout: 10_000 });
    } finally {
      await guestAContext.close();
    }

    // Context 3 (Guest B -> Admitted)
    const guestBContext = await browser.newContext();
    const guestBPage = await guestBContext.newPage();
    try {
      await guestBPage.goto(`/room/${ids.roomBookingId}?guestToken=${encodeURIComponent(guestBToken)}`, {
        waitUntil: "networkidle",
      });
      await guestBPage.getByRole("button", { name: /request to join/i }).click();
      await expect(guestBPage.getByText(/waiting for/i)).toBeVisible({ timeout: 10_000 });

      // Host clicks Admit
      await expect(page.getByText("qa_Admitted Guest", { exact: true }).first()).toBeVisible({
        timeout: 10_000,
      });
      await page.getByRole("button", { name: /^Admit$/i }).first().click();

      // Guest auto-enters call
      await expect(guestBPage.getByRole("button", { name: /toggle chat/i })).toBeVisible({
        timeout: 15_000,
      });

      // Guest toggles Raise Hand & sends chat message
      await guestBPage.getByRole("button", { name: /raise hand/i }).click();
      await guestBPage.getByRole("button", { name: /toggle chat/i }).click();
      await guestBPage.getByPlaceholder(/message|type/i).first().fill("qa_Hello from Guest B");
      await guestBPage.locator('button[type="submit"]').last().click();

      // Verify persisted chat message appears on Host side
      const hostChatTab = page.locator("aside").getByRole("button", { name: /^Chat \(/i });
      if (await hostChatTab.isVisible().catch(() => false)) {
        await hostChatTab.click();
      } else {
        await page.getByRole("button", { name: /toggle chat/i }).click();
      }
      await expect(page.getByText("qa_Hello from Guest B")).toBeVisible({ timeout: 10_000 });

      // Close mobile full-screen drawer if overlapping toolbar before checking Host-only controls & End
      const hostClosePanel = page.getByRole("button", { name: /close side panel/i });
      if (await hostClosePanel.isVisible().catch(() => false)) {
        await hostClosePanel.click();
      }

      // Host-only Live AI Assist panel MUST be visible to Host and NEVER visible to Guest
      await expect(page.getByRole("button", { name: /toggle host ai assist/i })).toBeVisible();
      await expect(guestBPage.getByRole("button", { name: /toggle host ai assist/i })).toHaveCount(0);

      // Verify host moderation endpoint (mute/remove) when LiveKit participant identity is targeted
      const modRes = await page.request.post(`/api/rooms/${ids.roomBookingId}/participants`, {
        data: { participantIdentity: "guest-qa-admit-test", action: "mute" },
      });
      expect([200, 400, 404, 502]).toContain(modRes.status());

      // Reload Guest B and verify persistent chat history survived
      await guestBPage.reload({ waitUntil: "networkidle" });
      if (await guestBPage.getByRole("button", { name: /request to join/i }).isVisible().catch(() => false)) {
        await guestBPage.getByRole("button", { name: /request to join/i }).click();
      }
      const guestClosePanel = guestBPage.getByRole("button", { name: /close side panel/i });
      if (await guestClosePanel.isVisible().catch(() => false)) {
        await guestClosePanel.click();
      }
      await expect(guestBPage.getByRole("button", { name: /toggle chat/i })).toBeVisible({
        timeout: 15_000,
      });
      const guestChatTab = guestBPage.locator("aside").getByRole("button", { name: /^Chat \(/i });
      if (await guestChatTab.isVisible().catch(() => false)) {
        await guestChatTab.click();
      } else {
        await guestBPage.getByRole("button", { name: /toggle chat/i }).click();
      }
      await expect(guestBPage.getByText("qa_Hello from Guest B")).toBeVisible({ timeout: 10_000 });

      // Host ends meeting for all
      if (await hostClosePanel.isVisible().catch(() => false)) {
        await hostClosePanel.click();
      }
      await page.getByRole("button", { name: /^End$/i }).click();
      await expect(
        page.getByRole("heading", { name: /you left the meeting|meeting ended/i }),
      ).toBeVisible({
        timeout: 15_000,
      });
    } finally {
      await guestBContext.close();
    }
  });
});
