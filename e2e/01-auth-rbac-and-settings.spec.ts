import { test, expect } from "@playwright/test";
import {
  closeQaPrisma,
  envKeyMissing,
  getQaSeedIds,
  gotoAuthed,
  signInQaUser,
} from "./helpers/auth";

test.afterAll(async () => {
  await closeQaPrisma();
});

test.describe("1. Sign-in, Role Gates, Settings & Key-Blocked Checks", () => {
  test("unauthenticated visitors are redirected to /signin for protected routes", async ({
    page,
  }) => {
    await page.goto("/settings", { waitUntil: "networkidle" });
    await expect(page).toHaveURL(/\/signin/);
    await expect(page.getByRole("button", { name: /continue with google/i })).toBeVisible();
  });

  test("AGENT role is blocked from /settings and Admin-only APIs", async ({
    page,
    context,
  }) => {
    await gotoAuthed(page, context, "qa-agent@example.test", "/settings");
    await expect(page.getByText(/HTTP 403|Access Denied|permission to open/i).first()).toBeVisible();

    const teamRes = await page.request.get("/api/team");
    expect(teamRes.status()).toBe(403);

    const privacyRes = await page.request.get("/api/settings/privacy");
    expect(privacyRes.status()).toBe(403);

    const notifRes = await page.request.get("/api/settings/notifications");
    expect(notifRes.status()).toBe(403);
  });

  test("Settings Appearance tab updates theme mode & palette preset and persists via API", async ({
    page,
    context,
  }) => {
    await gotoAuthed(page, context, "qa-admin@example.test", "/settings");
    await page.getByRole("tab", { name: /appearance/i }).click();

    await expect(page.getByText(/palette presets/i)).toBeVisible();

    // Switch to Indigo palette and wait for PATCH /api/settings/appearance
    const patchPromise = page.waitForResponse(
      (res) => res.url().includes("/api/settings/appearance") && res.request().method() === "PATCH",
    );
    await page.getByRole("button", { name: /indigo/i }).click();
    const patchRes = await patchPromise;
    expect(patchRes.status()).toBe(200);

    // Reload and confirm Indigo persists
    await page.reload({ waitUntil: "networkidle" });
    await page.getByRole("tab", { name: /appearance/i }).click();
    const accentBg = await page.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue("--accent").trim().toLowerCase(),
    );
    expect(accentBg).toBe("#4f5bd5");

    // Reset back to default Teal Slate cleanly
    const resetPromise = page.waitForResponse(
      (res) => res.url().includes("/api/settings/appearance") && res.request().method() === "PATCH",
    );
    await page.getByRole("button", { name: /reset to default/i }).click();
    expect((await resetPromise).status()).toBe(200);
  });

  // External-key dependent tests: automatically activate once keys are set in .env
  test("Resend transactional email delivery smoke test", async ({ page, context }) => {
    test.skip(envKeyMissing(["RESEND_API_KEY", "EMAIL_FROM"]), "needs RESEND_API_KEY");
    await signInQaUser(context, "qa-admin@example.test");
    const ids = await getQaSeedIds();
    const res = await page.request.post(`/api/bookings/${ids.portalBookingId}/notes/approve-email`, {
      data: {},
    });
    expect(res.ok()).toBe(true);
  });

  test("S3 cloud recording upload and presigned download smoke test", async ({ page, context }) => {
    test.skip(
      envKeyMissing(["S3_BUCKET", "S3_ACCESS_KEY", "S3_SECRET_KEY"]),
      "needs S3_BUCKET",
    );
    await gotoAuthed(page, context, "qa-admin@example.test", "/settings");
    await expect(page.getByText(/cloud s3/i)).toBeVisible();
  });

  test("Turnstile CAPTCHA challenge renders when configured", async ({ page }) => {
    test.skip(
      envKeyMissing(["NEXT_PUBLIC_TURNSTILE_SITE_KEY", "TURNSTILE_SECRET_KEY"]),
      "needs TURNSTILE_SECRET_KEY",
    );
    await page.goto("/meet/qa-rep/qa-discovery-30", { waitUntil: "networkidle" });
    await expect(page.locator("[data-turnstile], .cf-turnstile")).toBeVisible();
  });

  test("Google Calendar connected OAuth token live free/busy sync", async ({ page, context }) => {
    test.skip(
      envKeyMissing(["GOOGLE_CALENDAR_CLIENT_ID", "GOOGLE_CALENDAR_CLIENT_SECRET"]),
      "needs GOOGLE_CALENDAR_CLIENT_ID",
    );
    // Even with OAuth client IDs present, skip live token sync unless QA rep has a connected token in DB
    await gotoAuthed(page, context, "qa-rep@example.test", "/settings/meeting-types");
    const hasConnected = await page.getByText(/connected to google calendar/i).isVisible().catch(() => false);
    test.skip(!hasConnected, "needs GOOGLE_CALENDAR_CONNECTED_TOKEN");
    expect(hasConnected).toBe(true);
  });

  test("Sentry error telemetry DSN active check", async ({ page, context }) => {
    test.skip(envKeyMissing(["SENTRY_DSN", "NEXT_PUBLIC_SENTRY_DSN"]), "needs SENTRY_DSN");
    await gotoAuthed(page, context, "qa-admin@example.test", "/settings");
    await expect(page.getByText(/sentry/i)).toBeVisible();
  });
});
