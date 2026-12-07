export function isPrismaUniqueConstraintError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const code = (err as { code?: unknown }).code;
  return code === "P2002";
}

/**
 * Executes a transactional operation that generates unique codes (client 4-digit codes,
 * sequential campaign codes, or random booking slugs) and retries on PostgreSQL/Prisma
 * unique constraint conflicts (P2002) so concurrent creators never clash.
 */
export async function withUniqueRetry<T>(
  operation: (attempt: number) => Promise<T>,
  maxAttempts = 5,
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await operation(attempt);
    } catch (err) {
      if (isPrismaUniqueConstraintError(err) && attempt < maxAttempts) {
        lastError = err;
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}
