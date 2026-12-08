import crypto from "node:crypto";

export interface GuestRoomTokenPayload {
  bookingId: string;
  orgId: string;
  guestName: string;
  guestEmail: string;
  iat: number;
  exp: number;
}

export type VerifyGuestRoomTokenResult =
  | { valid: true; payload: GuestRoomTokenPayload }
  | { valid: false; reason: "MALFORMED" | "INVALID_SIGNATURE" | "EXPIRED" | "BOOKING_MISMATCH" };

const DOMAIN_PREFIX = "dfc-room-guest-v1";
const POST_MEETING_GRACE_MS = 2 * 60 * 60 * 1000; // 2 hours after scheduled end
const MIN_TTL_MS = 24 * 60 * 60 * 1000; // minimum 24 hours from issue

function resolveSigningSecret(explicitSecret?: string): string {
  const secret =
    explicitSecret ??
    process.env.AUTH_SECRET?.trim() ??
    (process.env.NODE_ENV !== "production"
      ? "demandflow-connect-local-dev-only-secret-min-32-chars"
      : "");
  if (!secret || secret.length < 16) {
    throw new Error("AUTH_SECRET must be configured to sign guest room tokens.");
  }
  return secret;
}

function signPayload(encoded: string, secret: string): string {
  return crypto
    .createHmac("sha256", `${DOMAIN_PREFIX}:${secret}`)
    .update(encoded)
    .digest("base64url");
}

export function createGuestRoomToken(
  params: {
    bookingId: string;
    orgId: string;
    guestName: string;
    guestEmail: string;
    bookingEndAt: Date;
    now?: Date;
    expiresAt?: Date;
  },
  explicitSecret?: string,
): string {
  const secret = resolveSigningSecret(explicitSecret);
  const now = params.now ?? new Date();
  const expMs = params.expiresAt
    ? params.expiresAt.getTime()
    : Math.max(
        params.bookingEndAt.getTime() + POST_MEETING_GRACE_MS,
        now.getTime() + MIN_TTL_MS,
      );

  const payload: GuestRoomTokenPayload = {
    bookingId: params.bookingId,
    orgId: params.orgId,
    guestName: params.guestName.trim(),
    guestEmail: params.guestEmail.trim().toLowerCase(),
    iat: Math.floor(now.getTime() / 1000),
    exp: Math.floor(expMs / 1000),
  };

  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = signPayload(encoded, secret);
  return `${encoded}.${sig}`;
}

export function verifyGuestRoomToken(
  token: string,
  options?: {
    expectedBookingId?: string;
    now?: Date;
    secret?: string;
  },
): VerifyGuestRoomTokenResult {
  if (!token || typeof token !== "string") {
    return { valid: false, reason: "MALFORMED" };
  }
  const parts = token.split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return { valid: false, reason: "MALFORMED" };
  }

  const [encoded, providedSig] = parts;
  let secret: string;
  try {
    secret = resolveSigningSecret(options?.secret);
  } catch {
    return { valid: false, reason: "INVALID_SIGNATURE" };
  }

  const expectedSig = signPayload(encoded, secret);
  const a = Buffer.from(providedSig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { valid: false, reason: "INVALID_SIGNATURE" };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
  } catch {
    return { valid: false, reason: "MALFORMED" };
  }

  if (
    !parsed ||
    typeof parsed !== "object" ||
    typeof (parsed as GuestRoomTokenPayload).bookingId !== "string" ||
    typeof (parsed as GuestRoomTokenPayload).orgId !== "string" ||
    typeof (parsed as GuestRoomTokenPayload).guestEmail !== "string" ||
    typeof (parsed as GuestRoomTokenPayload).exp !== "number"
  ) {
    return { valid: false, reason: "MALFORMED" };
  }

  const payload = parsed as GuestRoomTokenPayload;
  if (options?.expectedBookingId && payload.bookingId !== options.expectedBookingId) {
    return { valid: false, reason: "BOOKING_MISMATCH" };
  }

  const nowSec = Math.floor((options?.now ?? new Date()).getTime() / 1000);
  if (payload.exp <= nowSec) {
    return { valid: false, reason: "EXPIRED" };
  }

  return { valid: true, payload };
}

export function buildHostRoomUrl(bookingId: string, baseUrl?: string): string {
  const base = (
    baseUrl ??
    process.env.NEXT_PUBLIC_APP_URL?.trim() ??
    "http://localhost:3000"
  ).replace(/\/+$/, "");
  return `${base}/room/${encodeURIComponent(bookingId)}`;
}

export function buildGuestRoomJoinUrl(
  bookingId: string,
  guestToken: string,
  baseUrl?: string,
): string {
  return `${buildHostRoomUrl(bookingId, baseUrl)}?guestToken=${encodeURIComponent(guestToken)}`;
}
