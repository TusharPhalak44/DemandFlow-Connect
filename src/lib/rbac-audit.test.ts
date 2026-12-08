import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { isDevLoginEnabled } from "@/features/auth/lib/dev-login";

function collectRouteFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectRouteFiles(full));
    } else if (entry.name === "route.ts") {
      out.push(full);
    }
  }
  return out;
}

describe("Phase 6 Final Security Audit — Every API Route, Crons & Prod Guards", () => {
  it("verifies EVERY API route enforces auth(), CRON_SECRET, signed token, webhook signature, or public rate limit", () => {
    const root = process.cwd();
    const apiRoot = path.join(root, "src", "app", "api");
    const routes = collectRouteFiles(apiRoot);
    expect(routes.length).toBeGreaterThanOrEqual(45);

    const unprotected: string[] = [];

    for (const filePath of routes) {
      const rel = path.relative(root, filePath).replace(/\\/g, "/");
      const content = fs.readFileSync(filePath, "utf8");

      // 1. Auth.js handler itself
      if (rel === "src/app/api/auth/[...nextauth]/route.ts") continue;

      // 2. Cron routes must verify CRON_SECRET
      if (rel.startsWith("src/app/api/cron/")) {
        if (!content.includes("CRON_SECRET")) {
          unprotected.push(`${rel} (missing CRON_SECRET guard)`);
        }
        continue;
      }

      // 3. Webhooks must verify provider signature / secret
      if (rel.startsWith("src/app/api/webhooks/")) {
        const hasSigGuard =
          content.includes("receiveLiveKitWebhookEvent") ||
          content.includes("GOOGLE_WEBHOOK_SECRET") ||
          content.includes("x-goog-channel-token");
        if (!hasSigGuard) {
          unprotected.push(`${rel} (missing webhook signature guard)`);
        }
        continue;
      }

      // 4. Public booking & signed manage links must verify token or rate limit
      if (rel.startsWith("src/app/api/public/")) {
        const hasPublicGuard =
          content.includes("token") ||
          content.includes("rate-limit") ||
          content.includes("publicBookLimiter") ||
          content.includes("publicHoldLimiter") ||
          content.includes("publicSlotsLimiter");
        if (!hasPublicGuard) {
          unprotected.push(`${rel} (missing public token/rate-limit guard)`);
        }
        continue;
      }

      // 5. All other API routes MUST call auth() (plus service-layer RBAC & orgId checks)
      if (!content.includes("auth(")) {
        unprotected.push(`${rel} (missing auth() session check)`);
      }
    }

    expect(unprotected).toEqual([]);
  });

  it("ensures DEV_LOGIN is unconditionally disabled in production", () => {
    expect(
      isDevLoginEnabled({ NODE_ENV: "production", DEV_LOGIN: "true" }),
    ).toBe(false);
    expect(
      isDevLoginEnabled({ NODE_ENV: "production", DEV_LOGIN: "false" }),
    ).toBe(false);
  });

  it("defines all 4 production Vercel Cron schedules in vercel.json", () => {
    const raw = fs.readFileSync(path.join(process.cwd(), "vercel.json"), "utf8");
    const parsed = JSON.parse(raw) as { crons: Array<{ path: string; schedule: string }> };
    const paths = parsed.crons.map((c) => c.path);
    expect(paths).toContain("/api/cron/reminders");
    expect(paths).toContain("/api/cron/calendar-sync");
    expect(paths).toContain("/api/cron/ai-jobs");
    expect(paths).toContain("/api/cron/digest");
  });
});
