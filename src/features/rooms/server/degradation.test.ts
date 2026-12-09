import { describe, expect, it } from "vitest";
import { verifyTurnstileToken } from "@/features/public-booking/server/turnstile";

describe("Parked integration graceful degradation guards", () => {
  it("bypasses Turnstile cleanly when secret is set without site key (prevents half-configured booking lockout)", async () => {
    const prevSecret = process.env.TURNSTILE_SECRET_KEY;
    const prevSite = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
    try {
      process.env.TURNSTILE_SECRET_KEY = "test-secret-only";
      delete process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

      const res = await verifyTurnstileToken({ token: "" });
      expect(res.ok).toBe(true);
      expect(res.bypassed).toBe(true);
    } finally {
      if (prevSecret !== undefined) process.env.TURNSTILE_SECRET_KEY = prevSecret;
      else delete process.env.TURNSTILE_SECRET_KEY;
      if (prevSite !== undefined) process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = prevSite;
      else delete process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
    }
  });
});
