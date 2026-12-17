import http from "node:http";
import { test, expect } from "@playwright/test";
import { closeQaPrisma, getQaPrisma, gotoAuthed } from "./helpers/auth";

test.describe("3, 4 & 5. Agent Booking, Public /meet Reschedule/Cancel, and Embed Widget", () => {
  const createdContactEmails = [
    "qa-agent-e2e@example.test",
    "qa-public-e2e@example.test",
  ];

  test.afterAll(async () => {
    const prisma = getQaPrisma();
    const org = await prisma.organization.findUnique({ where: { slug: "taraj-global" } });
    if (org) {
      const contacts = await prisma.contact.findMany({
        where: { orgId: org.id, email: { in: createdContactEmails } },
        select: { id: true },
      });
      const contactIds = contacts.map((c) => c.id);
      if (contactIds.length > 0) {
        const bookings = await prisma.booking.findMany({
          where: { contactId: { in: contactIds } },
          select: { id: true },
        });
        const bookingIds = bookings.map((b) => b.id);
        if (bookingIds.length > 0) {
          await prisma.bookingReminder.deleteMany({ where: { bookingId: { in: bookingIds } } });
          await prisma.booking.deleteMany({ where: { id: { in: bookingIds } } });
        }
        await prisma.contact.deleteMany({ where: { id: { in: contactIds } } });
      }
      await prisma.slotHold.deleteMany({
        where: { orgId: org.id, campaign: { code: "9999-01" } },
      });
    }
    await closeQaPrisma();
  });

  test("3. Agent books via /book/qa-9999-01-desk (slot, intake, confirm) and booking appears on /calendar", async ({
    page,
    context,
  }) => {
    await gotoAuthed(page, context, "qa-agent@example.test", "/book/qa-9999-01-desk");

    await expect(page.getByText(/9999-01/i).first()).toBeVisible();

    // Ensure a day with open slots is active (days[0] might be empty after 20:00 local time)
    const slotLocator = page
      .locator("button")
      .filter({ hasText: /free|reps available/i })
      .first();

    if (!(await slotLocator.isVisible().catch(() => false))) {
      const dayButtons = page
        .locator("button")
        .filter({ hasText: /open/i });
      const count = await dayButtons.count();
      for (let i = 0; i < Math.min(count, 5); i += 1) {
        await dayButtons.nth(i).click();
        if (await slotLocator.isVisible().catch(() => false)) break;
      }
    }

    await expect(slotLocator).toBeVisible({ timeout: 15_000 });
    await slotLocator.click();

    // Fill prospect details & QA intake fields
    await page.getByLabel(/prospect name/i).fill("qa_Agent E2E Prospect");
    await page.getByLabel(/work email/i).fill("qa-agent-e2e@example.test");
    await page.locator("#agent-company").fill("qa_E2E Agent Corp");

    const sizeSelect = page.getByLabel(/qa_Company Size/i);
    if (await sizeSelect.isVisible().catch(() => false)) {
      await sizeSelect.selectOption("51-200");
    }
    const goalInput = page.getByLabel(/qa_Primary Goal/i);
    if (await goalInput.isVisible().catch(() => false)) {
      await goalInput.fill("qa_Automated SDR rollout");
    }

    await page.getByRole("button", { name: /confirm booking/i }).click();
    await expect(page.getByText(/meeting locked on rep calendar/i).first()).toBeVisible({
      timeout: 15_000,
    });

    // Confirm booking shows on Master Calendar
    await page.goto("/calendar", { waitUntil: "networkidle" });
    await expect(page.getByText(/Master Campaign Calendar/i)).toBeVisible();
    await expect(page.getByText("qa_Agent E2E Prospect").first()).toBeVisible({
      timeout: 15_000,
    });
  });

  test("4. Public /meet/qa-rep/qa-discovery-30 switches timezones, books, reschedules, and cancels via manage link", async ({
    page,
  }) => {
    await page.goto("/meet/qa-rep/qa-discovery-30", { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { name: "QA 30-Min Discovery" })).toBeVisible();

    // Verify timezone conversion updates displayed slot times cleanly
    const tzCombobox = page.locator("button[role='combobox']").first();
    await expect(tzCombobox).toBeVisible();
    await tzCombobox.click();
    await page.getByRole("option", { name: /America\/New_York/i }).click();
    await expect(page.getByText(/America\/New_York/i).first()).toBeVisible();

    // Pick first available time slot (places hold and jumps to step="details")
    const slotBtn = page
      .locator("button")
      .filter({ hasText: /\d{1,2}:\d{2}\s*(AM|PM)/i })
      .first();
    await expect(slotBtn).toBeVisible({ timeout: 15_000 });
    await slotBtn.click();

    await expect(page.getByText(/enter your details/i)).toBeVisible({ timeout: 15_000 });
    await page.getByPlaceholder("Alex Rivera").fill("qa_Public E2E Guest");
    await page.getByPlaceholder("alex@company.com").fill("qa-public-e2e@example.test");
    await page.getByPlaceholder("Acme Corp").fill("qa_Public Beta LLC");

    // Fill custom required intake question (qa_Focus Area *)
    const customTextInput = page
      .locator("form")
      .locator("div.space-y-1")
      .filter({ hasText: "qa_Focus Area" })
      .locator("input")
      .first();
    if (await customTextInput.isVisible().catch(() => false)) {
      await customTextInput.fill("qa_Multi-timezone scheduling");
    }

    await page.getByRole("button", { name: /confirm booking/i }).click();
    await expect(page.getByText(/booking confirmed|you're booked|confirmed/i).first()).toBeVisible({
      timeout: 15_000,
    });

    // Follow signed manage link rendered on confirmation card
    const manageLink = page.locator('a[href*="/booking/manage/"]').first();
    await expect(manageLink).toBeVisible();
    const manageHref = await manageLink.getAttribute("href");
    expect(manageHref).toBeTruthy();

    await page.goto(manageHref!, { waitUntil: "networkidle" });
    await expect(page.getByText(/Scheduled Session|QA 30-Min Discovery|Reschedule meeting/i).first()).toBeVisible();

    // Reschedule to another slot
    await page.getByRole("button", { name: /reschedule/i }).first().click();
    const altSlot = page
      .locator("button")
      .filter({ hasText: /\d{1,2}:\d{2}/i })
      .nth(1);
    await expect(altSlot).toBeVisible({ timeout: 15_000 });
    await altSlot.click();
    await page.getByRole("button", { name: /confirm new time/i }).click();
    await expect(page.getByText(/rescheduled/i).first()).toBeVisible({ timeout: 15_000 });

    // Cancel booking cleanly
    await page.getByRole("button", { name: /cancel booking|cancel meeting/i }).first().click();
    await page.getByRole("button", { name: /confirm cancellation|yes, cancel/i }).click();
    await expect(page.getByText(/cancelled/i).first()).toBeVisible({ timeout: 15_000 });
  });

  test("5. Embed widget loads cleanly inside a plain external HTML test page", async ({
    page,
  }) => {
    const appOrigin = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000";
    const server = http.createServer((_req, res) => {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(`<!doctype html>
<html>
  <head><meta charset="utf-8"><title>QA Embed Host Page</title></head>
  <body>
    <button id="qa-embed-trigger" data-demandflow-book="qa-rep/qa-discovery-30" data-demandflow-url="${appOrigin}">Book QA Call</button>
    <script src="${appOrigin}/embed.js"></script>
  </body>
</html>`);
    });

    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const port = (server.address() as { port: number }).port;

    try {
      await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: "networkidle" });
      await page.locator("#qa-embed-trigger").click();
      const iframe = page.locator("iframe[src*='/meet/qa-rep/qa-discovery-30?embed=true']");
      await expect(iframe).toBeVisible({ timeout: 15_000 });
      const frame = page.frameLocator("iframe[src*='/meet/qa-rep/qa-discovery-30?embed=true']");
      await expect(frame.getByRole("heading", { name: "QA 30-Min Discovery" })).toBeVisible({
        timeout: 15_000,
      });
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
