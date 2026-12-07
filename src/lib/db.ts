import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

export function assertDatabaseConfigured(
  env: Record<string, string | undefined> = process.env,
): string {
  const url = env.DATABASE_URL?.trim();
  if (!url) {
    throw new Error(
      "DATABASE_URL is not configured. Add DATABASE_URL to .env.local (see .env.example) and run `npm run db:migrate && npm run db:seed`.",
    );
  }
  return url;
}

export function getPrisma(): PrismaClient {
  assertDatabaseConfigured();
  if (!globalForPrisma.prisma) {
    globalForPrisma.prisma = new PrismaClient({
      log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
    });
  }
  return globalForPrisma.prisma;
}
