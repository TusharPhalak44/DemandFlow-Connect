import crypto from "node:crypto";
import { describe, expect, it } from "vitest";
import { decryptToken, encryptToken } from "./token-crypto";

describe("AES-256-GCM Calendar OAuth Token Encryption", () => {
  const validHexKey = crypto.randomBytes(32).toString("hex");
  const validBase64Key = crypto.randomBytes(32).toString("base64");

  it("encrypts and decrypts refresh tokens with unique random IVs", () => {
    const token = "1//0gExampleGoogleRefreshToken_987654321";
    const enc1 = encryptToken(token, validHexKey);
    const enc2 = encryptToken(token, validHexKey);

    expect(enc1.ciphertext).not.toBe(token);
    expect(enc1.iv).not.toBe(enc2.iv);
    expect(enc1.ciphertext).not.toBe(enc2.ciphertext);
    expect(decryptToken(enc1, validHexKey)).toBe(token);
    expect(decryptToken(enc2, validHexKey)).toBe(token);
  });

  it("supports 32-byte base64 keys as well as 64-char hex keys", () => {
    const encrypted = encryptToken("refresh-secret-abc", validBase64Key);
    expect(decryptToken(encrypted, validBase64Key)).toBe("refresh-secret-abc");
  });

  it("rejects tampered ciphertext or wrong key", () => {
    const encrypted = encryptToken("sensitive-token", validHexKey);
    const tampered = { ...encrypted, ciphertext: Buffer.from("tampered").toString("base64") };
    expect(() => decryptToken(tampered, validHexKey)).toThrow();
    expect(() => decryptToken(encrypted, validBase64Key)).toThrow();
  });

  it("fails loudly if key is missing or wrong length", () => {
    expect(() => encryptToken("abc", "")).toThrow(/CALENDAR_TOKEN_ENCRYPTION_KEY/);
    expect(() => encryptToken("abc", "short-key")).toThrow(/32 bytes/);
  });
});
