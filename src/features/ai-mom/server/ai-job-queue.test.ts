import { describe, expect, it } from "vitest";
import { AiConsentRequiredError } from "../lib/mom-schema";
import {
  computeBackoffNextRunAt,
  executeRetryableJobStep,
  shouldMarkJobFailed,
} from "./job-queue";

describe("AI Job Queue — retry, backoff & idempotent transitions", () => {
  it("computes exponential backoff minutes (2m, 4m, 8m)", () => {
    const base = new Date("2026-12-08T10:00:00.000Z");
    expect(computeBackoffNextRunAt(1, base).toISOString()).toBe(
      "2026-12-08T10:02:00.000Z",
    );
    expect(computeBackoffNextRunAt(2, base).toISOString()).toBe(
      "2026-12-08T10:04:00.000Z",
    );
    expect(computeBackoffNextRunAt(3, base).toISOString()).toBe(
      "2026-12-08T10:08:00.000Z",
    );
  });

  it("marks a job completed on first successful execution", async () => {
    let runs = 0;
    const outcome = await executeRetryableJobStep({
      currentAttempts: 0,
      maxAttempts: 3,
      now: new Date("2026-12-08T10:00:00.000Z"),
      runner: async () => {
        runs += 1;
      },
    });

    expect(runs).toBe(1);
    expect(outcome.status).toBe("COMPLETED");
    expect(outcome.attempts).toBe(1);
    expect(outcome.lastError).toBeNull();
    expect(outcome.nextRunAt).toBeNull();
  });

  it("returns PENDING with exponential backoff on transient failures before maxAttempts", async () => {
    const now = new Date("2026-12-08T10:00:00.000Z");
    const firstFail = await executeRetryableJobStep({
      currentAttempts: 0,
      maxAttempts: 3,
      now,
      runner: async () => {
        throw new Error("Deepgram 503 upstream timeout");
      },
    });

    expect(firstFail.status).toBe("PENDING");
    expect(firstFail.attempts).toBe(1);
    expect(firstFail.nextRunAt?.toISOString()).toBe("2026-12-08T10:02:00.000Z");
    expect(firstFail.lastError).toContain("Deepgram 503");

    const secondFail = await executeRetryableJobStep({
      currentAttempts: firstFail.attempts,
      maxAttempts: 3,
      now,
      runner: async () => {
        throw new Error("Gemini rate limited");
      },
    });

    expect(secondFail.status).toBe("PENDING");
    expect(secondFail.attempts).toBe(2);
    expect(secondFail.nextRunAt?.toISOString()).toBe(
      "2026-12-08T10:04:00.000Z",
    );
  });

  it("transitions to terminal FAILED when attempts reach maxAttempts", async () => {
    expect(shouldMarkJobFailed(2, 3)).toBe(false);
    expect(shouldMarkJobFailed(3, 3)).toBe(true);

    const terminal = await executeRetryableJobStep({
      currentAttempts: 2,
      maxAttempts: 3,
      now: new Date("2026-12-08T10:00:00.000Z"),
      runner: async () => {
        throw new Error("Persistent failure");
      },
    });

    expect(terminal.status).toBe("FAILED");
    expect(terminal.attempts).toBe(3);
    expect(terminal.nextRunAt).toBeNull();
    expect(terminal.lastError).toBe("Persistent failure");
  });

  it("immediately fails without retry when consent is missing", async () => {
    const outcome = await executeRetryableJobStep({
      currentAttempts: 0,
      maxAttempts: 3,
      now: new Date("2026-12-08T10:00:00.000Z"),
      runner: async () => {
        throw new AiConsentRequiredError("transcription");
      },
    });

    expect(outcome.status).toBe("FAILED");
    expect(outcome.attempts).toBe(1);
    expect(outcome.nextRunAt).toBeNull();
  });
});
