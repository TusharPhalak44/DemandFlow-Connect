import crypto from "node:crypto";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;

export interface EncryptedPayload {
  ciphertext: string;
  iv: string;
  tag: string;
}

function resolveEncryptionKey(rawKey?: string): Buffer {
  const value = (rawKey ?? process.env.CALENDAR_TOKEN_ENCRYPTION_KEY)?.trim();
  if (!value) {
    throw new Error(
      "CALENDAR_TOKEN_ENCRYPTION_KEY is not configured. Generate a 32-byte hex key with: node -e \"console.log(require('crypto').randomBytes(32).toString('hex'))\"",
    );
  }

  // Accept 64-char hex (32 bytes) or 44-char base64 (32 bytes)
  if (/^[0-9a-fA-F]{64}$/.test(value)) {
    return Buffer.from(value, "hex");
  }

  const fromBase64 = Buffer.from(value, "base64");
  if (fromBase64.length === 32) {
    return fromBase64;
  }

  throw new Error(
    "CALENDAR_TOKEN_ENCRYPTION_KEY must decode to exactly 32 bytes (64 hex chars or 32-byte base64).",
  );
}

export function encryptToken(plaintext: string, rawKey?: string): EncryptedPayload {
  if (!plaintext) {
    throw new Error("Cannot encrypt empty token");
  }
  const key = resolveEncryptionKey(rawKey);
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();

  return {
    ciphertext: encrypted.toString("base64"),
    iv: iv.toString("base64"),
    tag: tag.toString("base64"),
  };
}

export function decryptToken(payload: EncryptedPayload, rawKey?: string): string {
  const key = resolveEncryptionKey(rawKey);
  const iv = Buffer.from(payload.iv, "base64");
  const tag = Buffer.from(payload.tag, "base64");
  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(tag);

  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(payload.ciphertext, "base64")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}
