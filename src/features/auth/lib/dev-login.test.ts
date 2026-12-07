import { describe, expect, it } from "vitest";
import { isDevLoginEnabled } from "./dev-login";
import { assertDatabaseConfigured } from "@/lib/db";

describe("Phase 1 Hardening Guards", () => {
  it("disables seeded-role DEV_LOGIN in production even if DEV_LOGIN=true", () => {
    expect(isDevLoginEnabled({ NODE_ENV: "production", DEV_LOGIN: "true" })).toBe(false);
    expect(isDevLoginEnabled({ NODE_ENV: "production", DEV_LOGIN: "false" })).toBe(false);
    expect(isDevLoginEnabled({ NODE_ENV: "production" })).toBe(false);
  });

  it("disables DEV_LOGIN unless BOTH NODE_ENV=development AND DEV_LOGIN=true", () => {
    expect(isDevLoginEnabled({ NODE_ENV: "test", DEV_LOGIN: "true" })).toBe(false);
    expect(isDevLoginEnabled({ NODE_ENV: "development", DEV_LOGIN: "false" })).toBe(false);
    expect(isDevLoginEnabled({ NODE_ENV: "development" })).toBe(false);
    expect(isDevLoginEnabled({ NODE_ENV: "development", DEV_LOGIN: "true" })).toBe(true);
  });

  it("fails loudly when DATABASE_URL is missing or empty", () => {
    expect(() => assertDatabaseConfigured({})).toThrow(/DATABASE_URL is not configured/);
    expect(() => assertDatabaseConfigured({ DATABASE_URL: "   " })).toThrow(
      /DATABASE_URL is not configured/,
    );
    expect(
      assertDatabaseConfigured({ DATABASE_URL: "postgresql://user:pass@localhost:5432/db" }),
    ).toBe("postgresql://user:pass@localhost:5432/db");
  });
});
