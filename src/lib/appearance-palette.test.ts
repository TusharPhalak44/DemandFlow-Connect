import { describe, expect, it } from "vitest";
import {
  PALETTE_PRESETS,
  checkWhiteOnAccentContrast,
  contrastRatio,
  darkenHex,
  deriveCampaignColors,
  deriveDarkAccent,
  derivePaletteTokens,
  normalizeHex,
  rgbToHsl,
  hexToRgb,
} from "./appearance-palette";

describe("Appearance Palette Engine — Colour Derivation & WCAG AA Contrast", () => {
  it("defines all 6 presets and guarantees WCAG AA (>= 4.5:1) for white text on every light preset", () => {
    expect(PALETTE_PRESETS).toHaveLength(6);
    for (const preset of PALETTE_PRESETS) {
      const check = checkWhiteOnAccentContrast(preset.lightAccent);
      expect(check.passesAA, `${preset.name} (${preset.lightAccent})`).toBe(true);
      expect(check.ratio).toBeGreaterThanOrEqual(4.5);

      // Dark accent must also be readable against dark surface #1B222B (>= 4.5:1)
      expect(contrastRatio(preset.darkAccent, "#1B222B")).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("normalizes 3-digit and 6-digit hex inputs and rejects invalid strings", () => {
    expect(normalizeHex("#2f6f8f")).toBe("#2F6F8F");
    expect(normalizeHex("abc")).toBe("#AABBCC");
    expect(normalizeHex("  #09f ")).toBe("#0099FF");
    expect(normalizeHex("not-a-hex")).toBeNull();
    expect(normalizeHex("#12345")).toBeNull();
  });

  it("derives --accent-hover (~10% darker), --accent-soft (10% opacity), and a lighter dark-mode accent", () => {
    const base = "#2F6F8F";
    const hover = darkenHex(base, 0.1);
    const baseL = rgbToHsl(hexToRgb(base)).l;
    const hoverL = rgbToHsl(hexToRgb(hover)).l;

    expect(hoverL).toBeLessThan(baseL);
    expect(hoverL / baseL).toBeGreaterThan(0.85);
    expect(hoverL / baseL).toBeLessThan(0.95);

    const lightTokens = derivePaletteTokens("custom", base, "light");
    expect(lightTokens.accent).toBe("#2F6F8F");
    expect(lightTokens.accentHover).toBe(hover);
    expect(lightTokens.accentSoft).toBe("rgba(47, 111, 143, 0.1)");

    const darkAccent = deriveDarkAccent(base);
    expect(rgbToHsl(hexToRgb(darkAccent)).l).toBeGreaterThan(baseL);
    expect(contrastRatio(darkAccent, "#1B222B")).toBeGreaterThanOrEqual(4.5);
  });

  it("flags low-contrast custom colours (< 4.5:1) and suggests the nearest passing shade", () => {
    // Bright yellow fails contrast against white badly
    const yellowCheck = checkWhiteOnAccentContrast("#F4D03F");
    expect(yellowCheck.passesAA).toBe(false);
    expect(yellowCheck.ratio).toBeLessThan(4.5);
    expect(yellowCheck.suggestedRatio).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio("#FFFFFF", yellowCheck.suggestedHex)).toBeGreaterThanOrEqual(4.5);

    // Light sky blue also fails against white
    const skyCheck = checkWhiteOnAccentContrast("#7DD3FC");
    expect(skyCheck.passesAA).toBe(false);
    expect(skyCheck.suggestedRatio).toBeGreaterThanOrEqual(4.5);
    // Suggested shade stays in the same hue family (within 3 degrees)
    const origHue = rgbToHsl(hexToRgb("#7DD3FC")).h;
    const suggHue = rgbToHsl(hexToRgb(skyCheck.suggestedHex)).h;
    expect(Math.abs(origHue - suggHue)).toBeLessThan(3);
  });

  it("derives 12 harmonious calendar campaign colours from the chosen accent", () => {
    const indigoCampaigns = deriveCampaignColors("#4F5BD5", "light");
    const sageCampaigns = deriveCampaignColors("#3F7D64", "light");

    expect(indigoCampaigns).toHaveLength(12);
    expect(sageCampaigns).toHaveLength(12);
    expect(indigoCampaigns[0]!.solid).toBe("#4F5BD5");
    expect(sageCampaigns[0]!.solid).toBe("#3F7D64");
    expect(indigoCampaigns[0]!.solid).not.toBe(sageCampaigns[0]!.solid);

    // All light campaign text colours should achieve strong readability on soft tint
    for (const c of indigoCampaigns) {
      expect(contrastRatio(c.text, "#F4F7FA")).toBeGreaterThanOrEqual(4.5);
    }
  });
});
