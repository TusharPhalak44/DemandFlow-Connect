import crypto from "node:crypto";

export type BookingManageAction = "manage" | "reschedule" | "cancel";
export type BookingTokenRecipientRole = "prospect" | "rep";

export interface BookingManageTokenPayload {
  bookingId: string;
  orgId: string;
  action: BookingManageAction;
  recipientRole: BookingTokenRecipientRole;
  recipientEmail: string;
  /** Unix epoch seconds when this token expires */
  exp: number;
  /** Issued-at unix epoch seconds */
  iat: number;
}

export type VerifyBookingTokenResult =
  | { valid: true; payload: BookingManageTokenPayload }
  | { valid: false; reason: "MALFORMED" | "INVALID_SIGNATURE" | "EXPIRED" | "WRONG_ACTION" };

const DOMAIN_PREFIX = "dfc-booking-manage-v1";
const MIN_TTL_MS = 24 * 60 * 60 * 1000; // 24h
const MAX_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30d

function resolveSigningSecret(explicitSecret?: string): string {
  const secret =
    explicitSecret ??
    process.env.AUTH_SECRET?.trim() ??
    (process.env.NODE_ENV !== "production"
      ? "demandflow-connect-local-dev-only-secret-min-32-chars"
      : "");
  if (!secret || secret.length < 16) {
    throw new Error("AUTH_SECRET must be set to sign booking manage tokens.");
  }
  return secret;
}

function signEncodedPayload(encodedPayload: string, secret: string): string {
  return crypto
    .createHmac("sha256", `${DOMAIN_PREFIX}:${secret}`)
    .update(encodedPayload)
    .digest("base64url");
}

/**
 * Computes a sensible expiration timestamp for a booking action link:
 * at least 24h after booking end (or 24h from now), capped at 30 days.
 */
export function computeManageTokenExpiry(
  bookingEndAt: Date,
  now: Date = new Date(),
): number {
  const targetMs = Math.max(bookingEndAt.getTime() + MIN_TTL_MS, now.getTime() + MIN_TTL_MS);
  const cappedMs = Math.min(targetMs, now.getTime() + MAX_TTL_MS);
  return Math.floor(cappedMs / 1000);
}

export function createBookingManageToken(
  params: {
    bookingId: string;
    orgId: string;
    action?: BookingManageAction;
    recipientRole: BookingTokenRecipientRole;
    recipientEmail: string;
    expiresAt?: Date;
    bookingEndAt?: Date;
    now?: Date;
  },
  explicitSecret?: string,
): string {
  const secret = resolveSigningSecret(explicitSecret);
  const now = params.now ?? new Date();
  const exp = params.expiresAt
    ? Math.floor(params.expiresAt.getTime() / 1000)
    : computeManageTokenExpiry(params.bookingEndAt ?? now, now);

  const payload: BookingManageTokenPayload = {
    bookingId: params.bookingId,
    orgId: params.orgId,
    action: params.action ?? "manage",
    recipientRole: params.recipientRole,
    recipientEmail: params.recipientEmail.trim().toLowerCase(),
    iat: Math.floor(now.getTime() / 1000),
    exp,
  };

  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = signEncodedPayload(encoded, secret);
  return `${encoded}.${sig}`;
}

export function verifyBookingManageToken(
  token: string,
  options?: {
    now?: Date;
    requiredAction?: BookingManageAction;
    secret?: string;
  },
): VerifyBookingTokenResult {
  if (!token || typeof token !== "string") {
    return { valid: false, reason: "MALFORMED" };
  }

  const parts = token.split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return { valid: false, reason: "MALFORMED" };
  }

  const [encodedPayload, providedSig] = parts;
  let secret: string;
  try {
    secret = resolveSigningSecret(options?.secret);
  } catch {
    return { valid: false, reason: "INVALID_SIGNATURE" };
  }

  const expectedSig = signEncodedPayload(encodedPayload, secret);
  const providedBuf = Buffer.from(providedSig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (
    providedBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(providedBuf, expectedBuf)
  ) {
    return { valid: false, reason: "INVALID_SIGNATURE" };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(encodedPayload, "base64url").toString("utf8"));
  } catch {
    return { valid: false, reason: "MALFORMED" };
  }

  if (
    !parsed ||
    typeof parsed !== "object" ||
    typeof (parsed as BookingManageTokenPayload).bookingId !== "string" ||
    typeof (parsed as BookingManageTokenPayload).orgId !== "string" ||
    typeof (parsed as BookingManageTokenPayload).recipientEmail !== "string" ||
    typeof (parsed as BookingManageTokenPayload).exp !== "number"
  ) {
    return { valid: false, reason: "MALFORMED" };
  }

  const payload = parsed as BookingManageTokenPayload;
  const nowSec = Math.floor((options?.now ?? new Date()).getTime() / 1000);
  if (payload.exp <= nowSec) {
    return { valid: false, reason: "EXPIRED" };
  }

  if (
    options?.requiredAction &&
    payload.action !== "manage" &&
    payload.action !== options.requiredAction
  ) {
    return { valid: false, reason: "WRONG_ACTION" };
  }

  return { valid: true, payload };
}

export function buildBookingManageUrl(
  token: string,
  intent?: "reschedule" | "cancel",
): string {
  const base = (process.env.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3000").replace(
    /\/+$/,
    "",
  );
  const query = intent ? `?intent=${intent}` : "";
  return `${base}/booking/manage/${encodeURIComponent(token)}${query}`;
}
