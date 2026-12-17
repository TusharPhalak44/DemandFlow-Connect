import { test, expect } from "@playwright/test";

test.describe("Hosted Production Read-Only Smoke (@prod-smoke)", () => {
  test("@prod-smoke /signin renders Google OAuth cleanly with DEV_LOGIN disabled and security headers present", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => consoleErrors.push(err.message));

    const res = await page.goto("/signin", { waitUntil: "networkidle" });
    expect(res?.status()).toBe(200);

    await expect(page.getByRole("button", { name: /continue with google/i })).toBeVisible();
    // Critical security check: Dev role quick sign-in buttons must NEVER appear in production
    await expect(page.getByRole("button", { name: /tushar@tarajglobal/i })).toHaveCount(0);

    const headers = res?.headers() ?? {};
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["x-frame-options"]).toBeTruthy();

    expect(consoleErrors).toEqual([]);
  });

  test("@prod-smoke unauthenticated protected pages redirect to /signin cleanly", async ({
    page,
  }) => {
    await page.goto("/", { waitUntil: "networkidle" });
    await expect(page).toHaveURL(/\/signin/);

    await page.goto("/settings", { waitUntil: "networkidle" });
    await expect(page).toHaveURL(/\/signin/);
  });

  test("@prod-smoke cron endpoints reject unauthenticated calls and public unknown slug returns 404 cleanly", async ({
    page,
  }) => {
    const cronRes = await page.request.get("/api/cron/maintenance");
    expect(cronRes.status()).toBe(401);

    // Unauthenticated unknown internal path redirects to /signin (no 500)
    await page.goto("/qa-nonexistent-prod-smoke-404", { waitUntil: "networkidle" });
    await expect(page).toHaveURL(/\/signin/);

    // Public unknown booking slug renders clean unavailable/not-found state without 500
    const res = await page.goto("/meet/qa-nonexistent-user/qa-nonexistent-slug", {
      waitUntil: "networkidle",
    });
    expect(res?.status()).toBeLessThan(500);
    await expect(page.getByText(/404|not found|unavailable|expired/i).first()).toBeVisible();
  });
});
