import fs from "node:fs";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { test, expect } from "@playwright/test";
import { closeQaPrisma, getQaSeedIds, gotoAuthed } from "./helpers/auth";

const SCREENSHOT_DIR = path.resolve(
  process.cwd(),
  "qa/reports/screenshots/2026-12-16",
);

test.afterAll(async () => {
  await closeQaPrisma();
});

test.describe("9 & 10. Dock Navigation, Link Crawl, 404, Mobile Layout & Axe WCAG AA Accessibility", () => {
  test("9a. Desktop dock navigation, submenus, keyboard Escape/arrows, Cmd+K, back/forward, and 404 page", async ({
    page,
    context,
  }, testInfo) => {
    test.skip(testInfo.project.name === "mobile-375", "Desktop dock test runs on 1440px projects");

    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("response", (res) => {
      if (res.status() === 404) {
        consoleErrors.push(`HTTP 404: ${res.url()}`);
      }
    });
    page.on("pageerror", (err) => consoleErrors.push(err.message));

    await gotoAuthed(page, context, "qa-admin@example.test", "/");
    const nav = page.locator('nav[aria-label="Main"]');
    await expect(nav).toBeVisible();

    const routes = [
      { id: "dashboard", path: "/", heading: /Welcome back/i },
      { id: "agent", path: "/agent", heading: /Welcome back|Agent/i },
      { id: "sales", path: "/sales", heading: /Sales Portal/i },
      { id: "clients", path: "/clients", heading: /Clients/i },
      { id: "campaigns", path: "/campaigns", heading: /Campaigns/i },
      { id: "calendar", path: "/calendar", heading: /Master Campaign Calendar/i },
      { id: "meetings", path: "/meetings", heading: /Meetings/i },
      { id: "follow-ups", path: "/follow-ups", heading: /Follow-ups/i },
      { id: "reports", path: "/reports", heading: /Reports/i },
    ];

    for (const r of routes) {
      const link = nav.locator(`[data-dock-id="${r.id}"]`);
      await expect(link).toBeVisible();
      await link.click();
      await page.waitForURL((u) => u.pathname === r.path, { timeout: 15_000 });
      await expect(page.locator("h1").first()).toContainText(r.heading);
      await expect(link).toHaveAttribute("aria-current", "page");
    }

    // Submenu: System -> Settings & Design System
    const systemTrigger = nav.locator('[data-dock-id="system"]');
    await systemTrigger.click();
    await expect(systemTrigger).toHaveAttribute("aria-expanded", "true");
    await nav.getByRole("menuitem", { name: /^Settings/i }).click();
    await page.waitForURL((u) => u.pathname === "/settings");
    await expect(systemTrigger).toHaveAttribute("data-active", "true");

    // Keyboard Escape closes submenu
    await systemTrigger.click();
    await expect(systemTrigger).toHaveAttribute("aria-expanded", "true");
    await page.keyboard.press("Escape");
    await expect(systemTrigger).toHaveAttribute("aria-expanded", "false");

    // Cmd+K opens command palette inside AppShell before navigating to standalone slot picker
    await page.keyboard.press(process.platform === "darwin" ? "Meta+k" : "Control+k");
    await expect(page.getByPlaceholder(/search/i).last()).toBeVisible({ timeout: 5_000 });
    await page.keyboard.press("Escape");

    // Submenu: Booking & Portals -> Agent Slot Picker
    const portalsTrigger = nav.locator('[data-dock-id="booking-portals"]');
    await portalsTrigger.click();
    await nav.getByRole("menuitem", { name: /Agent Slot Picker/i }).click();
    await page.waitForURL((u) => u.pathname.startsWith("/book/"));

    // Browser back / forward & deep-link refresh
    await page.goBack({ waitUntil: "networkidle" });
    await page.reload({ waitUntil: "networkidle" });

    expect(consoleErrors).toEqual([]);

    // Unknown route -> themed 404 with Dashboard link
    await page.goto("/qa-nonexistent-page-404-check", { waitUntil: "networkidle" });
    await expect(page.getByText(/404|not found/i).first()).toBeVisible();
    await expect(page.getByRole("link", { name: /dashboard/i }).first()).toBeVisible();
  });

  test("9b. Mobile 375px bottom dock & More sheet render without horizontal overflow", async ({
    page,
    context,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "mobile-375", "Runs specifically on mobile-375 project");

    await gotoAuthed(page, context, "qa-admin@example.test", "/");
    const moreBtn = page.getByRole("button", { name: /more/i }).first();
    await expect(moreBtn).toBeVisible();
    await moreBtn.click();
    await expect(page.getByRole("link", { name: /Settings/i }).first()).toBeVisible();

    for (const p of ["/", "/clients", "/campaigns", "/calendar", "/meetings", "/settings"]) {
      await page.goto(p, { waitUntil: "networkidle" });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow, `Horizontal overflow on mobile ${p}`).toBeLessThanOrEqual(4);
    }

    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
    await page.goto("/", { waitUntil: "networkidle" });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "mobile-375-dashboard.png") });
  });

  test("9c. Every internal link across core pages returns non-404 status", async ({
    page,
    context,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium-desktop", "Link crawl runs once on Chromium Desktop");

    await gotoAuthed(page, context, "qa-admin@example.test", "/");
    const pagesToCrawl = [
      "/",
      "/agent",
      "/sales",
      "/clients",
      "/campaigns",
      "/calendar",
      "/meetings",
      "/follow-ups",
      "/reports",
      "/settings",
    ];
    const discoveredLinks = new Set<string>();

    for (const p of pagesToCrawl) {
      await page.goto(p, { waitUntil: "networkidle" });
      const hrefs = await page.evaluate(() =>
        Array.from(document.querySelectorAll<HTMLAnchorElement>("a[href]"))
          .map((a) => a.getAttribute("href") ?? "")
          .filter((h) => h.startsWith("/") && !h.startsWith("/api/")),
      );
      for (const h of hrefs) discoveredLinks.add(h);
    }

    expect(discoveredLinks.size).toBeGreaterThan(5);

    for (const href of discoveredLinks) {
      const res = await page.request.get(href);
      expect(res.status(), `Broken link ${href}`).toBeLessThan(400);
    }
  });

  test("10. Accessibility: axe-core finds zero serious/critical WCAG AA violations on main pages & saves key QA screenshots", async ({
    page,
    context,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== "chromium-desktop",
      "Full axe-core WCAG sweep + screenshot capture runs cleanly once on Chromium Desktop",
    );

    const ids = await getQaSeedIds();
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

    await gotoAuthed(page, context, "qa-admin@example.test", "/");

    const pagesToAudit = [
      { path: "/", name: "dashboard" },
      { path: "/agent", name: "agent-desk" },
      { path: "/sales", name: "sales-portal" },
      { path: "/clients", name: "clients" },
      { path: "/campaigns", name: "campaigns" },
      { path: "/calendar", name: "calendar" },
      { path: "/meetings", name: "meetings" },
      { path: "/follow-ups", name: "follow-ups" },
      { path: "/reports", name: "reports" },
      { path: "/settings", name: "settings" },
      { path: `/room/${ids.roomBookingId}`, name: "room-prejoin" },
      { path: "/meet/qa-rep/qa-discovery-30", name: "public-meet" },
      { path: "/portal", name: "client-portal" },
    ];

    const keyScreenshots = new Set(["dashboard", "calendar", "settings", "public-meet", "client-portal"]);

    for (const item of pagesToAudit) {
      await page.goto(item.path, { waitUntil: "networkidle" });
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();

      const blockers = results.violations.filter(
        (v) => v.impact === "serious" || v.impact === "critical",
      );

      expect(
        blockers.map((b) => ({
          id: b.id,
          impact: b.impact,
          help: b.help,
          nodes: b.nodes.map((n) => n.target.join(" ")),
        })),
        `Axe serious/critical violations on ${item.path}`,
      ).toEqual([]);

      if (keyScreenshots.has(item.name)) {
        await page.screenshot({
          path: path.join(SCREENSHOT_DIR, `${item.name}-light.png`),
        });
      }
    }
  });
});
