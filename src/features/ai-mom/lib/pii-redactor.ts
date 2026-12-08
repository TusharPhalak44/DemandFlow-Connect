import type { TranscriptSegment } from "./mom-schema";

const EMAIL_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const CARD_PATTERN = /\b(?:\d[ -]*?){13,19}\b/g;
const PAN_PATTERN = /\b[A-Z]{5}\d{4}[A-Z]\b/g;
const AADHAAR_PATTERN = /\b\d{4}[\s-]\d{4}[\s-]\d{4}\b/g;
const SSN_PATTERN = /\b\d{3}-\d{2}-\d{4}\b/g;
const PHONE_PATTERN =
  /(?:\+\d{1,3}[\s.-]?)?(?:\(?\d{2,5}\)?[\s.-]?){1,4}\d{3,5}\b/g;

/**
 * Deterministically scrubs common PII tokens (emails, phone numbers, card numbers,
 * PAN/Aadhaar/SSN identifiers) before transcripts are stored or sent to AI providers.
 */
export function redactPiiText(input: string): string {
  if (!input) return input;
  return input
    .replace(EMAIL_PATTERN, "[REDACTED_EMAIL]")
    .replace(CARD_PATTERN, (match) => {
      const digits = match.replace(/\D/g, "");
      return digits.length >= 13 && digits.length <= 19
        ? "[REDACTED_CARD]"
        : match;
    })
    .replace(SSN_PATTERN, "[REDACTED_ID]")
    .replace(AADHAAR_PATTERN, "[REDACTED_ID]")
    .replace(PAN_PATTERN, "[REDACTED_ID]")
    .replace(PHONE_PATTERN, (match) => {
      const digits = match.replace(/\D/g, "");
      return digits.length >= 10 && digits.length <= 15
        ? "[REDACTED_PHONE]"
        : match;
    });
}

export function redactTranscriptSegments(
  segments: TranscriptSegment[],
): TranscriptSegment[] {
  return segments.map((seg) => ({
    ...seg,
    text: redactPiiText(seg.text),
  }));
}
