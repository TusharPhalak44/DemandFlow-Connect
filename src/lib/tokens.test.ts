import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { CAMPAIGN_PALETTE, getCampaignToken } from "./tokens";
import { formatInitials } from "./utils";

function collectTsxFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectTsxFiles(full));
    } else if (entry.name.endsWith(".tsx")) {
      results.push(full);
    }
  }
  return results;
}

describe("DemandFlow Connect Design System Tokens", () => {
  it("defines 12 distinct campaign colours", () => {
    expect(CAMPAIGN_PALETTE).toHaveLength(12);
    const ids = new Set(CAMPAIGN_PALETTE.map((c) => c.id));
    expect(ids.size).toBe(12);
    expect(getCampaignToken(1).exampleCode).toBe("1010-02");
    expect(getCampaignToken(12).name).toBe("Slate Steel");
  });

  it("enforces zero hard-coded hex values across all TSX components and pages", () => {
    const root = process.cwd();
    const tsxFiles = [
      ...collectTsxFiles(path.join(root, "src", "components")),
      ...collectTsxFiles(path.join(root, "src", "features")),
      ...collectTsxFiles(path.join(root, "src", "app")),
    ];
    expect(tsxFiles.length).toBeGreaterThan(10);

    const hexRegex = /#[0-9a-fA-F]{3,8}\b/g;
    const violations: string[] = [];

    for (const filePath of tsxFiles) {
      const content = fs.readFileSync(filePath, "utf8");
      const matches = content.match(hexRegex);
      if (matches) {
        violations.push(`${path.relative(root, filePath)}: ${matches.join(", ")}`);
      }
    }

    expect(violations).toEqual([]);
  });

  it("formats avatar initials accurately", () => {
    expect(formatInitials("Arjun Mehta")).toBe("AM");
    expect(formatInitials("Dr. Claire Beaumont")).toBe("DB");
    expect(formatInitials("Tushar")).toBe("T");
  });
});
