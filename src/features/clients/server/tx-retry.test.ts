import { describe, expect, it, vi } from "vitest";
import { isPrismaUniqueConstraintError, withUniqueRetry } from "./tx-retry";

describe("withUniqueRetry (concurrent code conflict protection)", () => {
  it("retries Prisma P2002 unique violations and succeeds on a subsequent attempt", async () => {
    const op = vi
      .fn<(attempt: number) => Promise<string>>()
      .mockRejectedValueOnce({ code: "P2002", message: "Unique constraint failed on code" })
      .mockRejectedValueOnce({ code: "P2002", message: "Unique constraint failed on code" })
      .mockResolvedValueOnce("1012");

    const result = await withUniqueRetry(op, 5);
    expect(result).toBe("1012");
    expect(op).toHaveBeenCalledTimes(3);
  });

  it("does not retry non-P2002 errors", async () => {
    const op = vi.fn().mockRejectedValue(new Error("Validation failed"));
    await expect(withUniqueRetry(op, 5)).rejects.toThrow("Validation failed");
    expect(op).toHaveBeenCalledTimes(1);
    expect(isPrismaUniqueConstraintError(new Error("other"))).toBe(false);
  });

  it("throws after exhausting maxAttempts on repeated P2002 conflicts", async () => {
    const op = vi.fn().mockRejectedValue({ code: "P2002" });
    await expect(withUniqueRetry(op, 3)).rejects.toEqual({ code: "P2002" });
    expect(op).toHaveBeenCalledTimes(3);
  });
});
