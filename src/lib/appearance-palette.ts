// DemandFlow Connect — Appearance Palette Engine
// Pure colour derivation, WCAG 2.1 contrast calculation, nearest passing shade solver,
// and accent-derived muted 5-colour campaign palette generator.

export type ThemePreference = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";
export type DockSize = "small" | "medium" | "large";

export type PalettePresetId =
  | "teal-slate"
  | "indigo"
  | "sage"
  | "ocean-blue"
  | "graphite"
  | "clay";

export type AppearancePaletteId = PalettePresetId | "custom";

export interface PalettePreset {
  id: PalettePresetId;
  name: string;
  description: string;
  lightAccent: string;
  darkAccent: string;
}

export interface AppearancePreferences {
  mode: ThemePreference;
  palette: AppearancePaletteId;
  customAccent: string | null;
  dockMagnification: boolean;
  dockAutoHide: boolean;
  dockSize: DockSize;
}

export interface ContrastCheckResult {
  ratio: number;
  passesAA: boolean;
  suggestedHex: string;
  suggestedRatio: number;
}

export const DEFAULT_PALETTE_ID: PalettePresetId = "teal-slate";
export const DEFAULT_LIGHT_ACCENT = "#2F6F8F";
export const DEFAULT_DARK_ACCENT = "#5BA3C4";
export const DEFAULT_APPEARANCE: AppearancePreferences = {
  mode: "light",
  palette: DEFAULT_PALETTE_ID,
  customAccent: null,
  dockMagnification: true,
  dockAutoHide: false,
  dockSize: "medium",
};

export const APPEARANCE_STORAGE_KEY = "df-meet-appearance";
export const LEGACY_THEME_STORAGE_KEY = "df-meet-theme";

export const PALETTE_PRESETS: readonly PalettePreset[] = [
  {
    id: "teal-slate",
    name: "Teal Slate",
    description: "Default calm teal-blue",
    lightAccent: "#2F6F8F",
    darkAccent: "#5BA3C4",
  },
  {
    id: "indigo",
    name: "Indigo",
    description: "Structured studio indigo",
    lightAccent: "#4F5BD5",
    darkAccent: "#8B93F0",
  },
  {
    id: "sage",
    name: "Sage",
    description: "Quiet botanical green",
    lightAccent: "#3F7D64",
    darkAccent: "#6FB497",
  },
  {
    id: "ocean-blue",
    name: "Ocean Blue",
    description: "Clear executive cobalt",
    lightAccent: "#2563A8",
    darkAccent: "#6AA3E0",
  },
  {
    id: "graphite",
    name: "Graphite",
    description: "Minimalist monochrome slate",
    lightAccent: "#3F4A5A",
    darkAccent: "#9AA6B8",
  },
  {
    id: "clay",
    name: "Clay",
    description: "Warm muted terracotta",
    lightAccent: "#A8584A",
    darkAccent: "#D48A7C",
  },
] as const;

export function getPresetById(id: string | null | undefined): PalettePreset | undefined {
  return PALETTE_PRESETS.find((p) => p.id === id);
}

export function normalizeHex(input: string): string | null {
  const trimmed = input.trim();
  const match = /^#?([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.exec(trimmed);
  if (!match) return null;
  let hex = match[1]!.toUpperCase();
  if (hex.length === 3) {
    hex = hex
      .split("")
      .map((c) => c + c)
      .join("");
  }
  return `#${hex}`;
}

export interface RGB {
  r: number;
  g: number;
  b: number;
}

export interface HSL {
  h: number; // 0..360
  s: number; // 0..100
  l: number; // 0..100
}

export function hexToRgb(hex: string): RGB {
  const clean = normalizeHex(hex) ?? DEFAULT_LIGHT_ACCENT;
  const num = parseInt(clean.slice(1), 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function rgbToHex({ r, g, b }: RGB): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    "#" +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, "0").toUpperCase())
      .join("")
  );
}

export function rgbToHsl({ r, g, b }: RGB): HSL {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const delta = max - min;
  const l = (max + min) / 2;

  let h = 0;
  let s = 0;

  if (delta !== 0) {
    s = l > 0.5 ? delta / (2 - max - min) : delta / (max + min);
    switch (max) {
      case rn:
        h = ((gn - bn) / delta + (gn < bn ? 6 : 0)) * 60;
        break;
      case gn:
        h = ((bn - rn) / delta + 2) * 60;
        break;
      case bn:
        h = ((rn - gn) / delta + 4) * 60;
        break;
    }
  }

  return {
    h: (h + 360) % 360,
    s: s * 100,
    l: l * 100,
  };
}

export function hslToRgb({ h, s, l }: HSL): RGB {
  const hn = ((h % 360) + 360) % 360;
  const sn = Math.max(0, Math.min(100, s)) / 100;
  const ln = Math.max(0, Math.min(100, l)) / 100;

  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const x = c * (1 - Math.abs(((hn / 60) % 2) - 1));
  const m = ln - c / 2;

  let r1 = 0;
  let g1 = 0;
  let b1 = 0;

  if (hn < 60) [r1, g1, b1] = [c, x, 0];
  else if (hn < 120) [r1, g1, b1] = [x, c, 0];
  else if (hn < 180) [r1, g1, b1] = [0, c, x];
  else if (hn < 240) [r1, g1, b1] = [0, x, c];
  else if (hn < 300) [r1, g1, b1] = [x, 0, c];
  else [r1, g1, b1] = [c, 0, x];

  return {
    r: Math.round((r1 + m) * 255),
    g: Math.round((g1 + m) * 255),
    b: Math.round((b1 + m) * 255),
  };
}

export function hslToHex(hsl: HSL): string {
  return rgbToHex(hslToRgb(hsl));
}

export function relativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const linear = [r, g, b].map((channel) => {
    const s = channel / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * linear[0]! + 0.7152 * linear[1]! + 0.0722 * linear[2]!;
}

export function contrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

/**
 * Checks WCAG AA contrast (4.5:1) of white text (#FFFFFF) on the given accent hex.
 * If it fails, iteratively lowers HSL lightness to find the nearest passing shade.
 */
export function checkWhiteOnAccentContrast(hex: string): ContrastCheckResult {
  const normalized = normalizeHex(hex) ?? DEFAULT_LIGHT_ACCENT;
  const ratio = contrastRatio("#FFFFFF", normalized);
  if (ratio >= 4.5) {
    return {
      ratio,
      passesAA: true,
      suggestedHex: normalized,
      suggestedRatio: ratio,
    };
  }

  const baseHsl = rgbToHsl(hexToRgb(normalized));
  let lo = 0;
  let hi = baseHsl.l;
  let bestHex = hslToHex({ h: baseHsl.h, s: baseHsl.s, l: 0 });
  let bestRatio = contrastRatio("#FFFFFF", bestHex);

  for (let i = 0; i < 18; i++) {
    const mid = (lo + hi) / 2;
    const candidate = hslToHex({ h: baseHsl.h, s: baseHsl.s, l: mid });
    const candRatio = contrastRatio("#FFFFFF", candidate);
    if (candRatio >= 4.5) {
      bestHex = candidate;
      bestRatio = candRatio;
      lo = mid;
    } else {
      hi = mid;
    }
  }

  return {
    ratio,
    passesAA: false,
    suggestedHex: bestHex,
    suggestedRatio: bestRatio,
  };
}

/** Darken a hex colour by a relative percentage of its lightness (default ~10%). */
export function darkenHex(hex: string, amount = 0.1): string {
  const hsl = rgbToHsl(hexToRgb(hex));
  const nextL = Math.max(4, hsl.l * (1 - amount));
  return hslToHex({ h: hsl.h, s: hsl.s, l: nextL });
}

/** Automatically derive a lighter, AA-readable dark-mode accent from a light-mode accent hex. */
export function deriveDarkAccent(lightHex: string): string {
  const hsl = rgbToHsl(hexToRgb(lightHex));
  const targetS = hsl.s < 14 ? Math.min(20, hsl.s + 4) : Math.min(68, Math.max(36, hsl.s * 0.92));
  let targetL = Math.min(72, Math.max(56, hsl.l + 20));
  let candidate = hslToHex({ h: hsl.h, s: targetS, l: targetL });

  // Ensure >= 4.5:1 against dark surface #1B222B
  let guard = 0;
  while (contrastRatio(candidate, "#1B222B") < 4.6 && targetL < 82 && guard < 20) {
    targetL += 2;
    candidate = hslToHex({ h: hsl.h, s: targetS, l: targetL });
    guard++;
  }
  return candidate;
}

export function hexToRgba(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export interface DerivedPaletteTokens {
  accent: string;
  accentHover: string;
  accentActive: string;
  accentForeground: string;
  accentSoft: string;
  accentBorder: string;
  accentGlow: string;
  ctaShadow: string;
  campaigns: Array<{
    solid: string;
    soft: string;
    text: string;
  }>;
}

/**
 * Generates 5 calm, low-saturation campaign colours derived from the chosen accent hue,
 * repeated cleanly across campaign IDs 1..12 so calendar events always harmonize with the palette.
 */
export function deriveCampaignColors(
  baseAccentHex: string,
  resolvedTheme: ResolvedTheme,
): Array<{ solid: string; soft: string; text: string }> {
  const baseHsl = rgbToHsl(hexToRgb(baseAccentHex));
  const isNeutral = baseHsl.s < 16;

  // 5 calm harmonic offsets: primary accent, cool slate, botanical sage, warm sand, muted clay
  const specs = [
    { hOffset: 0, s: isNeutral ? 18 : Math.min(50, Math.max(28, baseHsl.s * 0.9)), lLight: 37, lDark: 58 },
    { hOffset: 16, s: 18, lLight: 43, lDark: 60 },
    { hOffset: -42, s: 24, lLight: 39, lDark: 56 },
    { hOffset: 165, s: 26, lLight: 45, lDark: 62 },
    { hOffset: 195, s: 26, lLight: 46, lDark: 63 },
  ];

  const five = specs.map((spec, idx) => {
    const h = (baseHsl.h + spec.hOffset + 360) % 360;
    const solid =
      idx === 0
        ? baseAccentHex
        : hslToHex({
            h,
            s: spec.s,
            l: resolvedTheme === "light" ? spec.lLight : spec.lDark,
          });
    const soft = hexToRgba(solid, resolvedTheme === "light" ? 0.10 : 0.14);
    const text =
      resolvedTheme === "light"
        ? hslToHex({ h, s: Math.min(45, spec.s + 6), l: 25 })
        : hslToHex({ h, s: Math.min(45, spec.s + 8), l: 82 });
    return { solid, soft, text };
  });

  // Map 12 campaign slots onto the 5 harmonious colours
  return Array.from({ length: 12 }, (_, idx) => five[idx % 5]!);
}

/**
 * Resolves the exact light and dark accent pair for a given palette preference.
 */
export function resolveAccentPair(
  palette: AppearancePaletteId,
  customAccent?: string | null,
): { lightAccent: string; darkAccent: string } {
  if (palette === "custom") {
    const normalized = normalizeHex(customAccent ?? "") ?? DEFAULT_LIGHT_ACCENT;
    return {
      lightAccent: normalized,
      darkAccent: deriveDarkAccent(normalized),
    };
  }

  const preset = getPresetById(palette) ?? PALETTE_PRESETS[0]!;
  return {
    lightAccent: preset.lightAccent,
    darkAccent: preset.darkAccent,
  };
}

/**
 * Computes all accent & campaign CSS variables for a palette + resolved theme mode.
 */
export function derivePaletteTokens(
  palette: AppearancePaletteId,
  customAccent: string | null | undefined,
  resolvedTheme: ResolvedTheme,
): DerivedPaletteTokens {
  const { lightAccent, darkAccent } = resolveAccentPair(palette, customAccent);
  const accent = resolvedTheme === "dark" ? darkAccent : lightAccent;
  const accentHover = darkenHex(accent, 0.10);
  const accentActive = darkenHex(accent, 0.18);

  const whiteContrast = contrastRatio("#FFFFFF", accent);
  const darkInk = "#0E151C";
  const darkContrast = contrastRatio(darkInk, accent);
  const accentForeground =
    resolvedTheme === "light"
      ? whiteContrast >= darkContrast
        ? "#FFFFFF"
        : darkInk
      : darkContrast >= whiteContrast
        ? darkInk
        : "#FFFFFF";

  const accentSoft = hexToRgba(accent, resolvedTheme === "light" ? 0.10 : 0.14);
  const accentBorder = hexToRgba(accent, resolvedTheme === "light" ? 0.24 : 0.28);
  const accentGlow = hexToRgba(accent, resolvedTheme === "light" ? 0.14 : 0.18);

  const ctaShadow =
    resolvedTheme === "light"
      ? `0 3px 10px ${hexToRgba(accent, 0.24)}, 2px 2px 6px rgba(163, 177, 198, 0.30)`
      : `0 3px 10px rgba(0, 0, 0, 0.35), 2px 2px 6px rgba(0, 0, 0, 0.40)`;

  const campaigns = deriveCampaignColors(accent, resolvedTheme);

  return {
    accent,
    accentHover,
    accentActive,
    accentForeground,
    accentSoft,
    accentBorder,
    accentGlow,
    ctaShadow,
    campaigns,
  };
}

/**
 * Applies ONLY accent & accent-derived campaign CSS variables onto an HTML element
 * (typically document.documentElement) without touching surfaces, text, borders, or status tokens.
 */
export function applyPaletteCssVars(
  element: HTMLElement,
  palette: AppearancePaletteId,
  customAccent: string | null | undefined,
  resolvedTheme: ResolvedTheme,
): DerivedPaletteTokens {
  const tokens = derivePaletteTokens(palette, customAccent, resolvedTheme);
  const style = element.style;

  style.setProperty("--accent", tokens.accent);
  style.setProperty("--accent-hover", tokens.accentHover);
  style.setProperty("--accent-active", tokens.accentActive);
  style.setProperty("--accent-foreground", tokens.accentForeground);
  style.setProperty("--accent-soft", tokens.accentSoft);
  style.setProperty("--accent-border", tokens.accentBorder);
  style.setProperty("--accent-glow", tokens.accentGlow);
  style.setProperty("--neu-cta", tokens.ctaShadow);

  tokens.campaigns.forEach((c, idx) => {
    const id = idx + 1;
    style.setProperty(`--campaign-${id}`, c.solid);
    style.setProperty(`--campaign-${id}-soft`, c.soft);
    style.setProperty(`--campaign-${id}-text`, c.text);
  });

  return tokens;
}

export function isValidPaletteId(value: unknown): value is AppearancePaletteId {
  if (typeof value !== "string") return false;
  return value === "custom" || PALETTE_PRESETS.some((p) => p.id === value);
}

export function isValidThemePreference(value: unknown): value is ThemePreference {
  return value === "light" || value === "dark" || value === "system";
}

export function isValidDockSize(value: unknown): value is DockSize {
  return value === "small" || value === "medium" || value === "large";
}
