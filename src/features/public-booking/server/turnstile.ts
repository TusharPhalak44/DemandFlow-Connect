export interface TurnstileVerifyResult {
  ok: boolean;
  bypassed: boolean;
  error?: string;
}

export function isTurnstileConfigured(): boolean {
  return Boolean(
    process.env.TURNSTILE_SECRET_KEY?.trim() &&
      process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim(),
  );
}

/**
 * Verifies a Cloudflare Turnstile token when keys are configured.
 * Automatically bypasses in local dev / when TURNSTILE_SECRET_KEY is not set.
 */
export async function verifyTurnstileToken(params: {
  token?: string | null;
  remoteIp?: string;
  secretKey?: string;
  siteKey?: string;
  fetchImpl?: typeof fetch;
}): Promise<TurnstileVerifyResult> {
  const secret = (params.secretKey ?? process.env.TURNSTILE_SECRET_KEY)?.trim();
  const siteKey = (params.siteKey ?? process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY)?.trim();
  // Require BOTH secret and siteKey (unless caller explicitly supplied secretKey in unit tests)
  if (!secret || (!params.secretKey && !siteKey)) {
    return { ok: true, bypassed: true };
  }

  const token = params.token?.trim();
  if (!token) {
    return {
      ok: false,
      bypassed: false,
      error: "Please complete the human verification challenge before booking.",
    };
  }

  const fetcher = params.fetchImpl ?? fetch;
  try {
    const res = await fetcher(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          secret,
          response: token,
          ...(params.remoteIp ? { remoteip: params.remoteIp } : {}),
        }),
      },
    );

    if (!res.ok) {
      return {
        ok: false,
        bypassed: false,
        error: "Verification service temporarily unavailable. Please retry.",
      };
    }

    const data = (await res.json()) as { success?: boolean; "error-codes"?: string[] };
    if (!data.success) {
      return {
        ok: false,
        bypassed: false,
        error: "Human verification failed. Please refresh the challenge and try again.",
      };
    }

    return { ok: true, bypassed: false };
  } catch {
    return {
      ok: false,
      bypassed: false,
      error: "Could not verify Cloudflare Turnstile challenge.",
    };
  }
}
