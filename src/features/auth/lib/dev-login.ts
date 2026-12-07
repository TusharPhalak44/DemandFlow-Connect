/**
 * Seeded-role local credentials sign-in is strictly restricted to local development
 * with explicit opt-in (`NODE_ENV=development` AND `DEV_LOGIN=true`).
 * Always returns false in production builds, regardless of DEV_LOGIN.
 */
export function isDevLoginEnabled(
  env: Record<string, string | undefined> = process.env,
): boolean {
  return env.NODE_ENV === "development" && env.DEV_LOGIN === "true";
}
