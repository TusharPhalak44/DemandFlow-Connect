import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function collectSourceFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectSourceFiles(full));
    } else if (/\.(ts|tsx|mjs|prisma)$/.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

describe("Phase 1 Security & Secrets Hygiene", () => {
  it("gitignores .env and .env.local files", () => {
    const gitignore = fs.readFileSync(path.join(process.cwd(), ".gitignore"), "utf8");
    const lines = gitignore.split(/\r?\n/).map((l) => l.trim());
    expect(lines).toContain(".env");
    expect(lines).toContain(".env.local");
    expect(lines).toContain(".env.*.local");
  });

  it("has permanently removed the in-memory dev-store fallback", () => {
    const devStorePath = path.join(
      process.cwd(),
      "src",
      "features",
      "team",
      "server",
      "dev-store.ts",
    );
    expect(fs.existsSync(devStorePath)).toBe(false);
  });

  it("contains no hardcoded production credentials or live API keys in src/ or prisma/", () => {
    const root = process.cwd();
    const files = [
      ...collectSourceFiles(path.join(root, "src")),
      ...collectSourceFiles(path.join(root, "prisma")),
    ].filter((f) => !f.endsWith(".test.ts"));

    const secretPatterns = [
      /postgres(?:ql)?:\/\/[^/\s"']+?:[^@\s"']+?@(?!localhost)/i,
      /\bre_[A-Za-z0-9]{20,}\b/,
      /\bsk_(?:live|test)_[A-Za-z0-9]{16,}\b/,
      /\bGOCSPX-[A-Za-z0-9_-]{16,}\b/,
    ];

    const findings: string[] = [];
    for (const file of files) {
      const text = fs.readFileSync(file, "utf8");
      for (const regex of secretPatterns) {
        if (regex.test(text)) {
          findings.push(`${path.relative(root, file)} matched ${regex.source}`);
        }
      }
    }
    expect(findings).toEqual([]);
  });
});
