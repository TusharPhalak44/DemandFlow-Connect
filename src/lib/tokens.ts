export type CampaignColorId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;

export interface CampaignPaletteToken {
  id: CampaignColorId;
  name: string;
  cssVar: `--campaign-${CampaignColorId}`;
  darkValue: string;
  lightValue: string;
  exampleCode: string;
}

export const CAMPAIGN_PALETTE: readonly CampaignPaletteToken[] = [
  { id: 1, name: "Electric Indigo", cssVar: "--campaign-1", darkValue: "#818CF8", lightValue: "#4F46E5", exampleCode: "1010-02" },
  { id: 2, name: "Cyan Pulse", cssVar: "--campaign-2", darkValue: "#22D3EE", lightValue: "#0891B2", exampleCode: "1010-03" },
  { id: 3, name: "Emerald Mint", cssVar: "--campaign-3", darkValue: "#34D399", lightValue: "#059669", exampleCode: "1024-01" },
  { id: 4, name: "Amber Gold", cssVar: "--campaign-4", darkValue: "#FBBF24", lightValue: "#D97706", exampleCode: "1024-02" },
  { id: 5, name: "Coral Rose", cssVar: "--campaign-5", darkValue: "#FB7185", lightValue: "#E11D48", exampleCode: "1042-01" },
  { id: 6, name: "Orchid Violet", cssVar: "--campaign-6", darkValue: "#C084FC", lightValue: "#9333EA", exampleCode: "1042-02" },
  { id: 7, name: "Sky Azure", cssVar: "--campaign-7", darkValue: "#38BDF8", lightValue: "#0284C7", exampleCode: "1055-01" },
  { id: 8, name: "Lime Spark", cssVar: "--campaign-8", darkValue: "#A3E635", lightValue: "#65A30D", exampleCode: "1055-02" },
  { id: 9, name: "Tangerine", cssVar: "--campaign-9", darkValue: "#FB923C", lightValue: "#EA580C", exampleCode: "1068-01" },
  { id: 10, name: "Teal Harbor", cssVar: "--campaign-10", darkValue: "#2DD4BF", lightValue: "#0D9488", exampleCode: "1068-02" },
  { id: 11, name: "Fuchsia Berry", cssVar: "--campaign-11", darkValue: "#E879F9", lightValue: "#C026D3", exampleCode: "1072-01" },
  { id: 12, name: "Slate Steel", cssVar: "--campaign-12", darkValue: "#94A3B8", lightValue: "#475569", exampleCode: "1072-02" },
] as const;

export interface CoreTokenDoc {
  token: string;
  label: string;
  darkValue: string;
  lightValue: string;
  usage: string;
  swatchClass: string;
}

export const SURFACE_TOKENS: readonly CoreTokenDoc[] = [
  { token: "--bg-canvas", label: "Canvas", darkValue: "#0B0D12", lightValue: "#F6F7F9", usage: "Primary page background", swatchClass: "bg-canvas" },
  { token: "--bg-surface", label: "Surface", darkValue: "#11141C", lightValue: "#FFFFFF", usage: "Cards, sidebar, containers", swatchClass: "bg-surface" },
  { token: "--bg-elevated", label: "Elevated", darkValue: "#171B26", lightValue: "#FFFFFF", usage: "Popovers, dialogs, dropdowns", swatchClass: "bg-elevated" },
  { token: "--bg-subtle", label: "Subtle", darkValue: "#1D2230", lightValue: "#EDF0F5", usage: "Secondary buttons, hover fills", swatchClass: "bg-subtle" },
  { token: "--bg-muted", label: "Muted", darkValue: "#141822", lightValue: "#F1F3F7", usage: "Table headers, inset tracks, skeletons", swatchClass: "bg-muted" },
];

export const ACCENT_AND_SEMANTIC_TOKENS: readonly CoreTokenDoc[] = [
  { token: "--accent", label: "Primary Accent", darkValue: "#6D5EF6", lightValue: "#5B4CE6", usage: "Primary CTA, active rail, focus ring", swatchClass: "bg-accent" },
  { token: "--live", label: "Live Telemetry", darkValue: "#22D3EE", lightValue: "#0891B2", usage: "Live meetings, recording dot, AI thinking", swatchClass: "bg-live" },
  { token: "--success", label: "Success", darkValue: "#34D399", lightValue: "#059669", usage: "Confirmed, qualified, connected", swatchClass: "bg-success" },
  { token: "--warning", label: "Warning", darkValue: "#FBBF24", lightValue: "#B45309", usage: "Pending approval, slot hold timer", swatchClass: "bg-warning" },
  { token: "--danger", label: "Danger", darkValue: "#F87171", lightValue: "#DC2626", usage: "Overdue, destructive actions, errors", swatchClass: "bg-danger" },
];

export function getCampaignToken(colorId: CampaignColorId): CampaignPaletteToken {
  return CAMPAIGN_PALETTE[colorId - 1] ?? CAMPAIGN_PALETTE[0]!;
}
