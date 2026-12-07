/**
 * Resolved DemandFlow Connect brand tokens for HTML email templates.
 * Email clients do not support CSS custom properties (var(--...)), so
 * templates import these semantic tokens from this .ts file rather than
 * hard-coding hex values inside .tsx files.
 */
export const EMAIL_TOKENS = {
  bgCanvas: "#090A0F",
  bgSurface: "#11131B",
  bgSubtle: "#181B26",
  borderSubtle: "#232736",
  borderStrong: "#2F3549",
  fgPrimary: "#F4F5F8",
  fgSecondary: "#A7B0C4",
  fgTertiary: "#768099",
  accent: "#6E56CF",
  accentSoft: "#1E1A36",
  accentText: "#FFFFFF",
  success: "#22C55E",
  successSoft: "#11281B",
  warning: "#F59E0B",
  warningSoft: "#2C200B",
  danger: "#EF4444",
  dangerSoft: "#2D1418",
  fontSans:
    "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
  fontMono:
    "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', monospace",
} as const;
