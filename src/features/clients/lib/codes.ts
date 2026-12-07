import { z } from "zod";
import crypto from "node:crypto";

export const clientCodeSchema = z
  .string()
  .trim()
  .regex(/^\d{4}$/, "Client code must be a 4-digit numeric code (e.g. 1010)");

export const campaignCodeSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}$/, "Campaign code must follow XXXX-NN format (e.g. 1010-02)");

export function generateNextClientCode(existingCodes: readonly string[]): string {
  const numeric = existingCodes
    .map((c) => Number.parseInt(c, 10))
    .filter((n) => Number.isFinite(n) && n >= 1000 && n <= 9999);

  if (numeric.length === 0) return "1010";
  const next = Math.max(...numeric) + 1;
  if (next > 9999) {
    throw new Error("All 4-digit client codes (1000–9999) are exhausted");
  }
  return String(next).padStart(4, "0");
}

export function generateNextCampaignCode(
  clientCode: string,
  existingCampaignCodes: readonly string[],
): string {
  const parsed = clientCodeSchema.parse(clientCode);
  const prefix = `${parsed}-`;

  const sequences = existingCampaignCodes
    .filter((code) => code.startsWith(prefix))
    .map((code) => Number.parseInt(code.slice(prefix.length), 10))
    .filter((n) => Number.isFinite(n) && n > 0);

  const nextSeq = sequences.length === 0 ? 1 : Math.max(...sequences) + 1;
  if (nextSeq > 99) {
    throw new Error(`Campaign sequence limit (99) exceeded for client ${parsed}`);
  }
  return `${parsed}-${String(nextSeq).padStart(2, "0")}`;
}

const SLUG_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

export function generateBookingSlug(campaignCode: string): string {
  const parsed = campaignCodeSchema.parse(campaignCode);
  const bytes = crypto.randomBytes(5);
  let suffix = "";
  for (let i = 0; i < 5; i += 1) {
    suffix += SLUG_ALPHABET[bytes[i]! % SLUG_ALPHABET.length];
  }
  return `${parsed}-${suffix}`;
}
