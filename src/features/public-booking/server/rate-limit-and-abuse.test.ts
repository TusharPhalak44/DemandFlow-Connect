import { describe, expect, it, vi } from "vitest";
import { isHoneypotTripped, validatePublicEmail } from "../lib/abuse-guard";
import { createRateLimiter, extractClientIp } from "./rate-limit";
import { verifyTurnstileToken } from "./turnstile";

describe("Public booking abuse protection (rate limiting, honeypot, email, Turnstile)", () => {
  it("enforces sliding-window per-IP rate limiting and recovers after window expiry", () => {
    const limiter = createRateLimiter({ maxRequests: 3, windowMs: 60_000 });
    const t0 = 1_700_000_000_000;

    expect(limiter.check("203.0.113.10", t0).allowed).toBe(true);
    expect(limiter.check("203.0.113.10", t0 + 1000).allowed).toBe(true);
    expect(limiter.check("203.0.113.10", t0 + 2000).remaining).toBe(0);

    const blocked = limiter.check("203.0.113.10", t0 + 3000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBeGreaterThan(0);

    // Different IP is unaffected
    expect(limiter.check("198.51.100.7", t0 + 3000).allowed).toBe(true);

    // After 60s window expires, original IP is allowed again
    expect(limiter.check("203.0.113.10", t0 + 61_000).allowed).toBe(true);
  });

  it("extracts client IP from x-forwarded-for or x-real-ip headers", () => {
    const h1 = new Headers({ "x-forwarded-for": "198.51.100.42, 10.0.0.1" });
    expect(extractClientIp(h1)).toBe("198.51.100.42");

    const h2 = new Headers({ "x-real-ip": "203.0.113.9" });
    expect(extractClientIp(h2)).toBe("203.0.113.9");
  });

  it("blocks disposable email domains and malformed addresses while allowing real work emails", () => {
    expect(validatePublicEmail("alice@acme.io")).toEqual({
      ok: true,
      email: "alice@acme.io",
    });

    const disposable = validatePublicEmail("bot@mailinator.com");
    expect(disposable.ok).toBe(false);
    if (!disposable.ok) expect(disposable.reason).toBe("DISPOSABLE_DOMAIN");

    const bad = validatePublicEmail("not-an-email");
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.reason).toBe("INVALID_FORMAT");
  });

  it("detects filled honeypot fields", () => {
    expect(isHoneypotTripped("")).toBe(false);
    expect(isHoneypotTripped("   ")).toBe(false);
    expect(isHoneypotTripped(undefined)).toBe(false);
    expect(isHoneypotTripped("https://spam-bot.example")).toBe(true);
  });

  it("bypasses Cloudflare Turnstile when secret key is missing and verifies strictly when configured", async () => {
    const devRes = await verifyTurnstileToken({ token: "", secretKey: "" });
    expect(devRes).toEqual({ ok: true, bypassed: true });

    const missingToken = await verifyTurnstileToken({
      token: "",
      secretKey: "real-secret-key",
    });
    expect(missingToken.ok).toBe(false);

    const mockFetch = vi.fn(async () =>
      new Response(JSON.stringify({ success: true }), { status: 200 }),
    );
    const verified = await verifyTurnstileToken({
      token: "valid-cf-token",
      remoteIp: "203.0.113.5",
      secretKey: "real-secret-key",
      fetchImpl: mockFetch as unknown as typeof fetch,
    });
    expect(verified).toEqual({ ok: true, bypassed: false });
    expect(mockFetch).toHaveBeenCalledOnce();
  });
});
