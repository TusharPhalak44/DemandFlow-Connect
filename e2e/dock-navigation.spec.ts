import { test, expect, type Page } from "@playwright/test";

const ADMIN_EMAIL = "tushar@tarajglobal.io";

async function signInAsAdmin(page: Page) {
  await page.goto("/signin", { waitUntil: "networkidle" });
  const devBtn = page.getByRole("button", { name: /tushar/i }).first();
  if (await devBtn.isVisible().catch(() => false)) {
    await devBtn.click();
    await page.waitForURL((url) => !url.pathname.startsWith("/signin"), { timeout: 15_000 });
    return;
  }

  // Fallback: email input if dev-login form is shown
  const emailInput = page.getByLabel(/work email/i);
  if (await emailInput.isVisible().catch(() => false)) {
    await emailInput.fill(ADMIN_EMAIL);
    await page.getByRole("button", { name: /continue with email/i }).click();
    await page.waitForURL((url) => !url.pathname.startsWith("/signin"), { timeout: 15_000 });
  }
}

test.describe("Floating Glass Dock, Submenus, Routing, 404 & Keyboard Accessibility", () => {
  test("clicks every top-level dock item, verifies URL, heading, active highlight, and zero console errors", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => consoleErrors.push(err.message));

    await signInAsAdmin(page);

    const dockItems = [
      { id: "dashboard", label: "Dashboard", path: "/", heading: /Welcome back/i },
      { id: "agent", label: "Agent Desk", path: "/agent", heading: /Welcome back|Agent/i },
      { id: "sales", label: "Sales Portal", path: "/sales", heading: /Sales Portal/i },
      { id: "clients", label: "Clients", path: "/clients", heading: /Clients/i },
      { id: "campaigns", label: "Campaigns", path: "/campaigns", heading: /Campaigns/i },
      { id: "calendar", label: "Calendar", path: "/calendar", heading: /Master Campaign Calendar/i },
      { id: "meetings", label: "Meetings", path: "/meetings", heading: /Meetings/i },
      { id: "follow-ups", label: "Follow-ups", path: "/follow-ups", heading: /Follow-ups/i },
      { id: "reports", label: "Reports", path: "/reports", heading: /Reports/i },
    ];

    const nav = page.locator('nav[aria-label="Main"]');
    await expect(nav).toBeVisible();

    for (const item of dockItems) {
      const link = nav.locator(`[data-dock-id="${item.id}"]`);
      await expect(link).toBeVisible();
      await link.click();
      await page.waitForURL((url) => url.pathname === item.path, { timeout: 15_000 });
      await expect(page.locator("h1").first()).toContainText(item.heading);
      await expect(link).toHaveAttribute("aria-current", "page");
      await expect(link).toHaveAttribute("data-active", "true");
    }

    expect(consoleErrors).toEqual([]);
  });

  test("clicks every submenu item in Booking & Portals and System, verifying parent highlights and external tabs", async ({
    page,
    context,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => consoleErrors.push(err.message));

    await signInAsAdmin(page);
    const nav = page.locator('nav[aria-label="Main"]');

    // --- System submenu: Settings & Design System ---
    const systemTrigger = nav.locator('[data-dock-id="system"]');
    await systemTrigger.click();
    await expect(systemTrigger).toHaveAttribute("aria-expanded", "true");

    await nav.getByRole("menuitem", { name: /^Settings/i }).click();
    await page.waitForURL((url) => url.pathname === "/settings");
    await expect(page.locator("h1").first()).toContainText(/Settings/i);
    await expect(systemTrigger).toHaveAttribute("data-active", "true");

    await systemTrigger.click();
    await nav.getByRole("menuitem", { name: /Design System/i }).click();
    await page.waitForURL((url) => url.pathname === "/design-system");
    await expect(page.locator("h1").first()).toContainText(/Design System/i);
    await expect(systemTrigger).toHaveAttribute("data-active", "true");

    // --- Booking & Portals submenu: Meeting Types, Agent Slot Picker, Client Portal (new tab), Public Booking (new tab) ---
    const bookingTrigger = nav.locator('[data-dock-id="booking-portals"]');
    await bookingTrigger.click();
    await expect(bookingTrigger).toHaveAttribute("aria-expanded", "true");
    await nav.getByRole("menuitem", { name: /Meeting Types/i }).click();
    await page.waitForURL((url) => url.pathname === "/settings/meeting-types");
    await expect(page.locator("h1").first()).toContainText(/Meeting Types/i);
    await expect(bookingTrigger).toHaveAttribute("data-active", "true");

    // Client Portal (opens in new tab)
    await bookingTrigger.click();
    const [portalPage] = await Promise.all([
      context.waitForEvent("page"),
      nav.getByRole("menuitem", { name: /Client Portal/i }).click(),
    ]);
    await portalPage.waitForLoadState("networkidle");
    expect(new URL(portalPage.url()).pathname).toBe("/portal");
    await expect(portalPage.locator("h1").first()).toBeVisible();
    await expect(portalPage.locator('nav[aria-label="Main"] [data-dock-id="booking-portals"]')).toHaveAttribute(
      "data-active",
      "true",
    );
    await portalPage.close();

    // Public Booking (opens in new tab)
    await bookingTrigger.click();
    const [publicPage] = await Promise.all([
      context.waitForEvent("page"),
      nav.getByRole("menuitem", { name: /Public Booking/i }).click(),
    ]);
    await publicPage.waitForLoadState("networkidle");
    expect(new URL(publicPage.url()).pathname).toMatch(/^\/(meet\/|settings\/meeting-types)/);
    await expect(publicPage.locator("h1").first()).toBeVisible();
    await publicPage.close();

    // Agent Slot Picker
    await bookingTrigger.click();
    await nav.getByRole("menuitem", { name: /Agent Slot Picker/i }).click();
    await page.waitForURL((url) => url.pathname.startsWith("/book/") || url.pathname === "/agent");
    await expect(page.locator("h1").first()).toBeVisible();

    expect(consoleErrors).toEqual([]);
  });

  test("supports detail page parent highlighting, breadcrumbs, browser back/forward, and deep-link refresh", async ({
    page,
  }) => {
    await signInAsAdmin(page);
    const nav = page.locator('nav[aria-label="Main"]');

    // Navigate Dashboard -> Clients -> first client detail
    await nav.locator('[data-dock-id="clients"]').click();
    await page.waitForURL((url) => url.pathname === "/clients");

    const firstClientLink = page.locator('table tbody tr a[href^="/clients/"]').first();
    if (await firstClientLink.isVisible().catch(() => false)) {
      await firstClientLink.click();
      await page.waitForURL((url) => /^\/clients\/[^/]+$/.test(url.pathname));
      await expect(nav.locator('[data-dock-id="clients"]')).toHaveAttribute("data-active", "true");
      await expect(page.locator('nav[aria-label="Breadcrumb"]')).toBeVisible();

      // Deep-link reload preserves active parent highlight
      await page.reload({ waitUntil: "networkidle" });
      await expect(nav.locator('[data-dock-id="clients"]')).toHaveAttribute("data-active", "true");

      // Browser Back -> /clients, Forward -> /clients/:id
      await page.goBack();
      await page.waitForURL((url) => url.pathname === "/clients");
      await expect(nav.locator('[data-dock-id="clients"]')).toHaveAttribute("aria-current", "page");

      await page.goForward();
      await page.waitForURL((url) => /^\/clients\/[^/]+$/.test(url.pathname));
      await expect(nav.locator('[data-dock-id="clients"]')).toHaveAttribute("data-active", "true");

      // Click breadcrumb back to Clients
      await page.locator('nav[aria-label="Breadcrumb"] a[href="/clients"]').click();
      await page.waitForURL((url) => url.pathname === "/clients");
    }

    // Back/forward between top-level routes
    await nav.locator('[data-dock-id="calendar"]').click();
    await page.waitForURL((url) => url.pathname === "/calendar");
    await page.reload({ waitUntil: "networkidle" });
    await expect(nav.locator('[data-dock-id="calendar"]')).toHaveAttribute("aria-current", "page");

    await page.goBack();
    await page.waitForURL((url) => url.pathname === "/clients");
    await expect(nav.locator('[data-dock-id="clients"]')).toHaveAttribute("aria-current", "page");
  });

  test("renders themed 404 page on unknown route with working Back to Dashboard link", async ({
    page,
  }) => {
    await signInAsAdmin(page);
    await page.goto("/unknown-route-404-test", { waitUntil: "networkidle" });
    await expect(page.getByText(/404/i)).toBeVisible();
    await expect(page.getByRole("link", { name: /Back to Dashboard/i })).toBeVisible();
    await page.getByRole("link", { name: /Back to Dashboard/i }).click();
    await page.waitForURL((url) => url.pathname === "/");
  });

  test("supports full keyboard navigation along the dock and inside submenus", async ({
    page,
  }) => {
    await signInAsAdmin(page);
    const nav = page.locator('nav[aria-label="Main"]');

    const dashboardTile = nav.locator('[data-dock-id="dashboard"]');
    await dashboardTile.focus();
    await expect(dashboardTile).toBeFocused();

    // ArrowRight moves to Agent Desk
    await page.keyboard.press("ArrowRight");
    await expect(nav.locator('[data-dock-id="agent"]')).toBeFocused();

    // ArrowLeft returns to Dashboard
    await page.keyboard.press("ArrowLeft");
    await expect(dashboardTile).toBeFocused();

    // Jump to System submenu and open with Enter
    const systemTrigger = nav.locator('[data-dock-id="system"]');
    await systemTrigger.focus();
    await page.keyboard.press("Enter");
    await expect(systemTrigger).toHaveAttribute("aria-expanded", "true");

    // ArrowDown moves between Settings and Design System inside the menu
    await expect(nav.getByRole("menuitem", { name: /^Settings/i })).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(nav.getByRole("menuitem", { name: /Design System/i })).toBeFocused();

    // Escape closes submenu and returns focus to trigger
    await page.keyboard.press("Escape");
    await expect(systemTrigger).toHaveAttribute("aria-expanded", "false");
    await expect(systemTrigger).toBeFocused();
  });

  test("renders responsive mobile bottom bar and More glass sheet below 1024px", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await signInAsAdmin(page);

    const mobileNav = page.locator('nav[aria-label="Main mobile"]');
    await expect(mobileNav).toBeVisible();
    await expect(page.locator('nav[aria-label="Main"]')).toBeHidden();

    await mobileNav.getByRole("button", { name: /More navigation/i }).click();
    await expect(page.getByText(/More Pages/i)).toBeVisible();
    await expect(page.getByRole("link", { name: /Sales Portal/i })).toBeVisible();
    await expect(page.getByRole("link", { name: /^Settings$/i })).toBeVisible();
  });
});
