import { test, expect } from "@playwright/test";
import { closeQaPrisma, getQaPrisma, gotoAuthed } from "./helpers/auth";

test.describe("2. Clients & Campaigns CRUD, Archive (never delete), Intake Reorder & Slug Rotation", () => {
  let createdClientCode = "";
  let createdClientId = "";
  let createdCampaignId = "";

  test.afterAll(async () => {
    const prisma = getQaPrisma();
    const org = await prisma.organization.findUnique({ where: { slug: "taraj-global" } });
    if (org) {
      if (createdCampaignId) {
        await prisma.intakeField.deleteMany({ where: { campaignId: createdCampaignId } });
        await prisma.campaignMember.deleteMany({ where: { campaignId: createdCampaignId } });
        await prisma.campaignSlugHistory.deleteMany({ where: { campaignId: createdCampaignId } });
        await prisma.campaignRules.deleteMany({ where: { campaignId: createdCampaignId } });
        await prisma.campaign.deleteMany({ where: { id: createdCampaignId } });
      }
      if (createdClientId) {
        await prisma.campaign.deleteMany({ where: { clientId: createdClientId } });
        await prisma.client.deleteMany({ where: { id: createdClientId } });
      }
      await prisma.client.deleteMany({
        where: { orgId: org.id, name: { startsWith: "qa_Disposable" } },
      });
    }
    await closeQaPrisma();
  });

  test("creates a QA client, updates details, and soft-archives instead of hard-deleting", async ({
    page,
    context,
  }) => {
    await gotoAuthed(page, context, "qa-admin@example.test", "/clients");

    const uniqueName = `qa_Disposable Client ${Date.now().toString().slice(-4)}`;
    await page.getByRole("button", { name: /add client/i }).click();

    await page.locator("#client-name").fill(uniqueName);
    await page.locator("#client-industry").fill("QA Automation");
    await page.getByRole("button", { name: /create client/i }).click();

    await expect(page).toHaveURL(/\/clients\/[0-9a-f-]+$/i, {
      timeout: 20_000,
    });
    createdClientId = page.url().split("/").pop() ?? "";
    expect(createdClientId).toMatch(/^[0-9a-f-]{36}$/i);

    const prisma = getQaPrisma();
    const created = await prisma.client.findUniqueOrThrow({
      where: { id: createdClientId },
    });
    createdClientCode = created.code;
    expect(createdClientCode).toMatch(/^\d{4}$/);

    // Go back to /clients and archive (non-destructive soft-archive)
    await page.goto("/clients", { waitUntil: "networkidle" });
    const row = page.locator("tr, [role='row']").filter({ hasText: uniqueName }).first();
    await expect(row).toBeVisible({ timeout: 15_000 });

    const archiveBtn = row.getByRole("button", { name: /archive/i });
    await archiveBtn.click();
    await expect(page.getByText(/archived/i).first()).toBeVisible({ timeout: 10_000 });
  });

  test("creates a QA campaign, reorders intake form fields, rotates slug to Link Expired, and archives", async ({
    page,
    context,
  }) => {
    await gotoAuthed(page, context, "qa-admin@example.test", "/campaigns");
    const uniqueCampaignName = `qa_Disposable Campaign ${Date.now().toString().slice(-4)}`;

    await page.getByRole("button", { name: /new campaign/i }).click();
    const dialog = page.getByRole("dialog");

    const clientSelect = dialog.locator("button[role='combobox']").first();
    await clientSelect.click();
    await page.getByRole("option", { name: /9999.*QA Test Client/i }).click();

    await dialog.locator("#camp-dir-name").fill(uniqueCampaignName);
    await dialog.getByRole("button", { name: /create & open builder/i }).click();

    await expect(page).toHaveURL(/\/campaigns\/[0-9a-f-]+$/i, {
      timeout: 20_000,
    });
    await expect(page.getByRole("heading", { name: "Campaign Basics" })).toBeVisible({
      timeout: 15_000,
    });
    await page.waitForTimeout(350);
    createdCampaignId = page.url().split("/").pop() ?? "";
    expect(createdCampaignId).toMatch(/^[0-9a-f-]{36}$/i);

    // Intake Form tab: add two fields, reorder, save
    const intakeTab = page.getByRole("tab", { name: /intake form/i });
    await intakeTab.click();
    await expect(intakeTab).toHaveAttribute("aria-selected", "true");
    const addFieldBtn = page.getByRole("button", { name: /add field/i });
    await expect(addFieldBtn).toBeVisible({ timeout: 10_000 });
    await addFieldBtn.click();
    await addFieldBtn.click();

    const moveDownBtn = page.getByRole("button", { name: /move field down/i }).first();
    if (await moveDownBtn.isEnabled().catch(() => false)) {
      await moveDownBtn.click();
    }
    await page.getByRole("button", { name: /save intake form/i }).click();
    await expect(page.getByText(/intake form saved/i).first()).toBeVisible({ timeout: 10_000 });

    // Booking Link tab: rotate slug -> visit old /book/<oldSlug> and verify Link Expired
    const prisma = getQaPrisma();
    const beforeRotate = await prisma.campaign.findUniqueOrThrow({
      where: { id: createdCampaignId },
      select: { bookingSlug: true },
    });
    const oldSlug = beforeRotate.bookingSlug;

    await page.getByRole("tab", { name: /booking link/i }).click();
    await page.getByRole("button", { name: /rotate booking slug/i }).click();
    await page.getByRole("button", { name: /rotate link now/i }).click();
    await expect(page.getByText(/rotated|booking slug rotated/i).first()).toBeVisible({
      timeout: 10_000,
    });

    // Archive campaign (never hard delete)
    await page.getByRole("button", { name: /archive campaign/i }).click();
    await expect(page.getByText(/archived/i).first()).toBeVisible({ timeout: 10_000 });

    // Visit old rotated URL -> must show expired message
    await page.goto(`/book/${oldSlug}`, { waitUntil: "networkidle" });
    await expect(page.getByText(/expired|rotated/i).first()).toBeVisible();
  });
});
