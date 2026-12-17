import { test, expect } from "@playwright/test";
import { closeQaPrisma, getQaPrisma, getQaSeedIds, gotoAuthed } from "./helpers/auth";

test.describe("7 & 8. MoM Editor/Export, Follow-ups Board, Reports CSV Export, and Client Portal Isolation", () => {
  test.beforeAll(async () => {
    const prisma = getQaPrisma();
    const ids = await getQaSeedIds();
    await prisma.meetingMom.update({
      where: { bookingId: ids.momBookingId },
      data: {
        summary: "qa_Fixture summary covering automated meeting scheduling rollout for 40 SDRs.",
        approvedAt: null,
        approvedByUserId: null,
      },
    });
  });

  test.afterAll(async () => {
    const prisma = getQaPrisma();
    const ids = await getQaSeedIds();
    await prisma.meetingMom.update({
      where: { bookingId: ids.momBookingId },
      data: {
        summary: "qa_Fixture summary covering automated meeting scheduling rollout for 40 SDRs.",
        approvedAt: null,
        approvedByUserId: null,
      },
    });
    await prisma.bookingActionItem.updateMany({
      where: { bookingId: ids.momBookingId, title: "qa_Send InfoSec brief" },
      data: { completed: false, completedAt: null },
    });
    await closeQaPrisma();
  });

  test("7. MoM Editor: loads fixture transcript, edits MoM, approves, and exports valid PDF & DOCX", async ({
    page,
    context,
  }) => {
    const ids = await getQaSeedIds();
    await gotoAuthed(page, context, "qa-rep@example.test", `/meetings?bookingId=${ids.momBookingId}`);

    // Switch to Notes & MoM tab inside booking detail sheet
    const notesTab = page.getByRole("tab", { name: /notes/i }).first();
    await expect(notesTab).toBeVisible({ timeout: 15_000 });
    await notesTab.click();

    // Fixture transcript visible
    await expect(page.getByText(/reliable booking routing for 40 SDRs/i)).toBeVisible({
      timeout: 15_000,
    });

    // Edit MoM
    await page.getByRole("button", { name: /edit mom/i }).click();
    const summaryBox = page.locator("textarea").first();
    await expect(summaryBox).toBeVisible();
    await summaryBox.fill("qa_Updated executive MoM summary verified during QA regression.");
    await page.getByRole("button", { name: /save changes|save mom/i }).click();
    await expect(page.getByText(/qa_Updated executive MoM summary/i)).toBeVisible({
      timeout: 10_000,
    });

    // Approve MoM
    await page.getByRole("button", { name: /approve & email/i }).click();
    await expect(page.getByText(/Approved/i).first()).toBeVisible({ timeout: 10_000 });

    // Verify PDF & DOCX export binary headers & non-empty payload via authenticated request
    const pdfRes = await page.request.get(`/api/bookings/${ids.momBookingId}/notes/export?format=pdf`);
    expect(pdfRes.status()).toBe(200);
    expect(pdfRes.headers()["content-type"]).toContain("application/pdf");
    const pdfBuf = await pdfRes.body();
    expect(pdfBuf.subarray(0, 5).toString("ascii")).toBe("%PDF-");
    expect(pdfBuf.byteLength).toBeGreaterThan(500);

    const docxRes = await page.request.get(`/api/bookings/${ids.momBookingId}/notes/export?format=docx`);
    expect(docxRes.status()).toBe(200);
    expect(docxRes.headers()["content-type"]).toContain("wordprocessingml");
    const docxBuf = await docxRes.body();
    expect(docxBuf.subarray(0, 2).toString("ascii")).toBe("PK");
    expect(docxBuf.byteLength).toBeGreaterThan(1000);
  });

  test("8a. Follow-ups board toggles action item completion state", async ({ page, context }) => {
    await gotoAuthed(page, context, "qa-rep@example.test", "/follow-ups");
    await expect(page.getByText("Follow-ups & Minutes")).toBeVisible();
    await expect(page.getByText("qa_Send InfoSec brief").first()).toBeVisible({ timeout: 10_000 });

    const itemCheckbox = page
      .locator("label, div")
      .filter({ hasText: "qa_Send InfoSec brief" })
      .locator('input[type="checkbox"], button[role="checkbox"]')
      .first();
    await itemCheckbox.click();
    await expect(page.getByText(/action item completed|completed/i).first()).toBeVisible({
      timeout: 10_000,
    });
  });

  test("8b. Reports page renders analytics and exports CSV report", async ({ page, context }) => {
    await gotoAuthed(page, context, "qa-admin@example.test", "/reports");
    await expect(page.getByRole("heading", { name: /reports/i }).first()).toBeVisible();

    const csvRes = await page.request.get("/api/reports/export");
    expect(csvRes.status()).toBe(200);
    expect(csvRes.headers()["content-type"]).toContain("text/csv");
    const csvText = await csvRes.text();
    expect(csvText.split("\n").length).toBeGreaterThanOrEqual(1);
    expect(csvText).toContain("Booked");
  });

  test("8c. CLIENT_VIEWER portal shows ONLY Client 9999 and excludes other clients", async ({
    page,
    context,
  }) => {
    await gotoAuthed(page, context, "qa-client-viewer@example.test", "/portal");
    await expect(page.getByText("QA Test Client Portal")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/9999 · QA Test Client/i).first()).toBeVisible();
    await expect(page.getByText(/qa_Approved Client Portal summary/i).first()).toBeVisible();

    // Must never leak other clients or confidential objections
    const bodyText = await page.locator("body").innerText();
    expect(bodyText).not.toContain("VantaScale Cloud");
    expect(bodyText).not.toContain("Northstar Ledger");
    expect(bodyText).not.toContain("Internal confidential pricing objection");
  });
});
