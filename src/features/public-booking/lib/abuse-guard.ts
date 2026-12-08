const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Curated blocklist of common disposable / temporary email domains to block spam bookings.
 */
export const DISPOSABLE_EMAIL_DOMAINS = new Set<string>([
  "10minutemail.com",
  "10minutemail.net",
  "dispostable.com",
  "fakeinbox.com",
  "getairmail.com",
  "getnada.com",
  "guerrillamail.biz",
  "guerrillamail.com",
  "guerrillamail.de",
  "guerrillamail.net",
  "guerrillamail.org",
  "mailcatch.com",
  "maildrop.cc",
  "mailinator.com",
  "mailnesia.com",
  "mintemail.com",
  "mohmal.com",
  "mytemp.email",
  "sharklasers.com",
  "spamgourmet.com",
  "temp-mail.io",
  "temp-mail.org",
  "tempail.com",
  "tempmail.com",
  "tempmail.net",
  "tempmailo.com",
  "throwawaymail.com",
  "trashmail.com",
  "trashmail.me",
  "yopmail.com",
  "yopmail.fr",
  "yopmail.net",
]);

export function validatePublicEmail(rawEmail: string):
  | { ok: true; email: string }
  | { ok: false; reason: "INVALID_FORMAT" | "DISPOSABLE_DOMAIN"; message: string } {
  const email = rawEmail.trim().toLowerCase();
  if (!EMAIL_REGEX.test(email) || email.length > 254) {
    return {
      ok: false,
      reason: "INVALID_FORMAT",
      message: "Please enter a valid work or personal email address.",
    };
  }

  const domain = email.split("@")[1] ?? "";
  if (DISPOSABLE_EMAIL_DOMAINS.has(domain)) {
    return {
      ok: false,
      reason: "DISPOSABLE_DOMAIN",
      message: "Disposable email addresses are not accepted. Please use your work email.",
    };
  }

  return { ok: true, email };
}

export function isHoneypotTripped(honeypotValue: unknown): boolean {
  return typeof honeypotValue === "string" && honeypotValue.trim().length > 0;
}
