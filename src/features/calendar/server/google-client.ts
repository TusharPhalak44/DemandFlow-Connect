export const OAUTH_STATE_COOKIE = "dfc_gcal_state";

export const GOOGLE_CALENDAR_SCOPES = [
  "https://www.googleapis.com/auth/calendar.freebusy",
  "https://www.googleapis.com/auth/calendar.events",
] as const;

export class GoogleTokenRevokedError extends Error {
  constructor(message = "Google Calendar refresh token was revoked or expired.") {
    super(message);
    this.name = "GoogleTokenRevokedError";
  }
}

export function getGoogleCalendarOAuthConfig() {
  const clientId = process.env.GOOGLE_CALENDAR_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CALENDAR_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    throw new Error(
      "Google Calendar OAuth credentials are not configured. Set GOOGLE_CALENDAR_CLIENT_ID and GOOGLE_CALENDAR_CLIENT_SECRET in .env.local.",
    );
  }
  return { clientId, clientSecret };
}

export function isGoogleCalendarOAuthConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_CALENDAR_CLIENT_ID?.trim() &&
      process.env.GOOGLE_CALENDAR_CLIENT_SECRET?.trim(),
  );
}

export function getGoogleCallbackUrl(): string {
  const base = (process.env.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3000").replace(
    /\/+$/,
    "",
  );
  return `${base}/api/integrations/google/callback`;
}

export function buildGoogleCalendarAuthUrl(state: string): string {
  const { clientId } = getGoogleCalendarOAuthConfig();
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: getGoogleCallbackUrl(),
    response_type: "code",
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    scope: GOOGLE_CALENDAR_SCOPES.join(" "),
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

export async function exchangeGoogleCode(code: string): Promise<{
  accessToken: string;
  refreshToken: string | null;
  expiresIn: number;
  scope: string;
}> {
  const { clientId, clientSecret } = getGoogleCalendarOAuthConfig();
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: getGoogleCallbackUrl(),
      grant_type: "authorization_code",
    }),
  });

  const data = (await res.json()) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    scope?: string;
    error?: string;
    error_description?: string;
  };

  if (!res.ok || !data.access_token) {
    throw new Error(data.error_description || data.error || "Google OAuth code exchange failed");
  }

  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token ?? null,
    expiresIn: data.expires_in ?? 3600,
    scope: data.scope ?? "",
  };
}

export async function refreshGoogleAccessToken(refreshToken: string): Promise<string> {
  const { clientId, clientSecret } = getGoogleCalendarOAuthConfig();
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      refresh_token: refreshToken,
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: "refresh_token",
    }),
  });

  const data = (await res.json()) as {
    access_token?: string;
    error?: string;
    error_description?: string;
  };

  if (data.error === "invalid_grant" || res.status === 400 || res.status === 401) {
    throw new GoogleTokenRevokedError(
      data.error_description || "Google Calendar access was revoked. Please reconnect.",
    );
  }

  if (!res.ok || !data.access_token) {
    throw new Error(data.error_description || data.error || "Failed to refresh Google access token");
  }

  return data.access_token;
}

export async function fetchGooglePrimaryCalendarEmail(accessToken: string): Promise<string | null> {
  const res = await fetch("https://www.googleapis.com/calendar/v3/calendars/primary", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (res.ok) {
    const data = (await res.json()) as { id?: string };
    if (data.id) return data.id;
  }

  // Fallback using calendar.events narrow scope: events.list returns primary calendar email in `summary`
  const eventsRes = await fetch(
    "https://www.googleapis.com/calendar/v3/calendars/primary/events?maxResults=1",
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );
  if (eventsRes.ok) {
    const data = (await eventsRes.json()) as { summary?: string };
    if (data.summary && data.summary.includes("@")) return data.summary;
  }

  return null;
}

export interface FreeBusyPeriod {
  start: string;
  end: string;
}

/**
 * Calls Google Calendar freeBusy.query in batches of up to 50 calendars per request.
 * Returns only busy start/end intervals (never private event titles).
 */
export async function queryGoogleFreeBusy(params: {
  accessToken: string;
  calendarIds: string[];
  timeMinUtc: Date;
  timeMaxUtc: Date;
}): Promise<FreeBusyPeriod[]> {
  const ids = params.calendarIds.length > 0 ? params.calendarIds : ["primary"];
  const allPeriods: FreeBusyPeriod[] = [];

  for (let i = 0; i < ids.length; i += 50) {
    const batch = ids.slice(i, i + 50);
    const res = await fetch("https://www.googleapis.com/calendar/v3/freeBusy", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${params.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        timeMin: params.timeMinUtc.toISOString(),
        timeMax: params.timeMaxUtc.toISOString(),
        timeZone: "UTC",
        items: batch.map((id) => ({ id })),
      }),
    });

    if (res.status === 401) {
      throw new GoogleTokenRevokedError("Google access token rejected by freeBusy API.");
    }

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Google freeBusy.query failed (${res.status}): ${errText.slice(0, 240)}`);
    }

    const payload = (await res.json()) as {
      calendars?: Record<string, { busy?: FreeBusyPeriod[] }>;
    };

    for (const cal of Object.values(payload.calendars ?? {})) {
      for (const period of cal.busy ?? []) {
        if (period.start && period.end) {
          allPeriods.push(period);
        }
      }
    }
  }

  return allPeriods;
}

export async function insertGoogleCalendarEvent(params: {
  accessToken: string;
  calendarId?: string;
  summary: string;
  description: string;
  startUtc: Date;
  endUtc: Date;
  attendeeEmails: string[];
}): Promise<{ id: string; htmlLink?: string }> {
  const calId = encodeURIComponent(params.calendarId ?? "primary");
  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/${calId}/events?sendUpdates=all`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${params.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        summary: params.summary,
        description: params.description,
        start: { dateTime: params.startUtc.toISOString(), timeZone: "UTC" },
        end: { dateTime: params.endUtc.toISOString(), timeZone: "UTC" },
        attendees: params.attendeeEmails.map((email) => ({ email })),
      }),
    },
  );

  if (res.status === 401) {
    throw new GoogleTokenRevokedError("Google Calendar token rejected during event creation.");
  }

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Google events.insert failed (${res.status}): ${errText.slice(0, 240)}`);
  }

  const data = (await res.json()) as { id: string; htmlLink?: string };
  return data;
}

export async function patchGoogleCalendarEvent(params: {
  accessToken: string;
  calendarId?: string;
  eventId: string;
  startUtc: Date;
  endUtc: Date;
  summary?: string;
  description?: string;
}): Promise<{ id: string }> {
  const calId = encodeURIComponent(params.calendarId ?? "primary");
  const evId = encodeURIComponent(params.eventId);
  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/${calId}/events/${evId}?sendUpdates=all`,
    {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${params.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        start: { dateTime: params.startUtc.toISOString(), timeZone: "UTC" },
        end: { dateTime: params.endUtc.toISOString(), timeZone: "UTC" },
        ...(params.summary ? { summary: params.summary } : {}),
        ...(params.description ? { description: params.description } : {}),
      }),
    },
  );

  if (res.status === 401) {
    throw new GoogleTokenRevokedError("Google Calendar token rejected during event update.");
  }

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Google events.patch failed (${res.status}): ${errText.slice(0, 240)}`);
  }

  return (await res.json()) as { id: string };
}

export async function deleteGoogleCalendarEvent(params: {
  accessToken: string;
  calendarId?: string;
  eventId: string;
}): Promise<void> {
  const calId = encodeURIComponent(params.calendarId ?? "primary");
  const evId = encodeURIComponent(params.eventId);
  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/${calId}/events/${evId}?sendUpdates=all`,
    {
      method: "DELETE",
      headers: { Authorization: `Bearer ${params.accessToken}` },
    },
  );

  if (res.status === 401) {
    throw new GoogleTokenRevokedError("Google Calendar token rejected during event deletion.");
  }

  // Treat 404/410 as already deleted
  if (res.status === 404 || res.status === 410) {
    return;
  }

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Google events.delete failed (${res.status}): ${errText.slice(0, 240)}`);
  }
}

export async function watchGoogleCalendarEvents(params: {
  accessToken: string;
  channelId: string;
  webhookUrl: string;
  webhookToken: string;
}): Promise<{ resourceId: string; expiration: Date }> {
  const res = await fetch(
    "https://www.googleapis.com/calendar/v3/calendars/primary/events/watch",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${params.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        id: params.channelId,
        type: "web_hook",
        address: params.webhookUrl,
        token: params.webhookToken,
      }),
    },
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Google events.watch failed (${res.status}): ${errText.slice(0, 240)}`);
  }

  const data = (await res.json()) as { resourceId: string; expiration: string };
  return {
    resourceId: data.resourceId,
    expiration: new Date(Number(data.expiration)),
  };
}
