/**
 * Lightweight Sentry error reporter using Sentry's standard HTTP envelope API.
 * Zero runtime bloat when SENTRY_DSN / NEXT_PUBLIC_SENTRY_DSN is unset.
 */
function parseSentryDsn(dsn: string): {
  envelopeUrl: string;
  publicKey: string;
} | null {
  try {
    const url = new URL(dsn);
    const projectId = url.pathname.replace(/^\/+/, "");
    if (!url.username || !projectId) return null;
    return {
      envelopeUrl: `${url.protocol}//${url.host}/api/${projectId}/envelope/`,
      publicKey: url.username,
    };
  } catch {
    return null;
  }
}

export async function captureMonitoringException(
  error: unknown,
  context?: Record<string, string | number | boolean | undefined>,
): Promise<void> {
  const err = error instanceof Error ? error : new Error(String(error));
  const dsn = (
    process.env.SENTRY_DSN ||
    process.env.NEXT_PUBLIC_SENTRY_DSN ||
    ""
  ).trim();

  if (!dsn) {
    if (process.env.NODE_ENV !== "test") {
      console.error("[DemandFlow Monitor]", err.message, context ?? {});
    }
    return;
  }

  const parsed = parseSentryDsn(dsn);
  if (!parsed) return;

  const eventId =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().replace(/-/g, "")
      : `${Date.now()}0000000000000000000`.slice(0, 32);

  const envelopeHeader = JSON.stringify({
    event_id: eventId,
    sent_at: new Date().toISOString(),
  });
  const itemHeader = JSON.stringify({ type: "event" });
  const payload = JSON.stringify({
    event_id: eventId,
    level: "error",
    platform: "javascript",
    environment: process.env.VERCEL_ENV || process.env.NODE_ENV || "production",
    message: err.message,
    tags: {
      app: "demandflow-connect",
      ...(context ?? {}),
    },
    exception: {
      values: [
        {
          type: err.name || "Error",
          value: err.message,
        },
      ],
    },
  });

  try {
    await fetch(parsed.envelopeUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-sentry-envelope",
        "X-Sentry-Auth": `Sentry sentry_version=7, sentry_key=${parsed.publicKey}, sentry_client=demandflow-connect/1.0`,
      },
      body: `${envelopeHeader}\n${itemHeader}\n${payload}`,
    });
  } catch {
    // Never throw from monitoring reporter
  }
}
