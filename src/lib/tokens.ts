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
  { id: 1, name: "Teal Slate", cssVar: "--campaign-1", darkValue: "#5BA3C4", lightValue: "#2F6F8F", exampleCode: "1010-02" },
  { id: 2, name: "Harbor Slate", cssVar: "--campaign-2", darkValue: "#7F96AD", lightValue: "#5A6E82", exampleCode: "1010-03" },
  { id: 3, name: "Calm Sage", cssVar: "--campaign-3", darkValue: "#6FA391", lightValue: "#4E7A6A", exampleCode: "1024-01" },
  { id: 4, name: "Warm Sand", cssVar: "--campaign-4", darkValue: "#BAA478", lightValue: "#9A8357", exampleCode: "1024-02" },
  { id: 5, name: "Muted Clay", cssVar: "--campaign-5", darkValue: "#BC847B", lightValue: "#9B645B", exampleCode: "1042-01" },
  { id: 6, name: "Teal Mist", cssVar: "--campaign-6", darkValue: "#5BA3C4", lightValue: "#2F6F8F", exampleCode: "1042-02" },
  { id: 7, name: "Nordic Slate", cssVar: "--campaign-7", darkValue: "#7F96AD", lightValue: "#5A6E82", exampleCode: "1055-01" },
  { id: 8, name: "Meadow Sage", cssVar: "--campaign-8", darkValue: "#6FA391", lightValue: "#4E7A6A", exampleCode: "1055-02" },
  { id: 9, name: "Dune Sand", cssVar: "--campaign-9", darkValue: "#BAA478", lightValue: "#9A8357", exampleCode: "1068-01" },
  { id: 10, name: "Terra Clay", cssVar: "--campaign-10", darkValue: "#BC847B", lightValue: "#9B645B", exampleCode: "1068-02" },
  { id: 11, name: "Deep Teal", cssVar: "--campaign-11", darkValue: "#5BA3C4", lightValue: "#2F6F8F", exampleCode: "1072-01" },
  { id: 12, name: "Slate Steel", cssVar: "--campaign-12", darkValue: "#7F96AD", lightValue: "#5A6E82", exampleCode: "1072-02" },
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
  { token: "--bg", label: "Canvas", darkValue: "#151A21", lightValue: "#EEF2F6", usage: "Primary soft grey-blue app background", swatchClass: "bg-canvas" },
  { token: "--surface", label: "Surface", darkValue: "#1B222B", lightValue: "#F4F7FA", usage: "Neumorphic raised cards, tables, containers", swatchClass: "bg-surface" },
  { token: "--surface-raised", label: "Raised", darkValue: "#222B36", lightValue: "#FFFFFF", usage: "Active tabs, button hover highlights", swatchClass: "bg-elevated" },
  { token: "--surface-subtle", label: "Subtle", darkValue: "#1F2731", lightValue: "#EAEFF5", usage: "Muted badges, subtle row pills", swatchClass: "bg-subtle" },
  { token: "--glass-bg", label: "Glass", darkValue: "rgba(27,34,43,0.6)", lightValue: "rgba(255,255,255,0.55)", usage: "Floating chrome: topbar, sidebar, modals, popovers", swatchClass: "surface-glass" },
];

export const ACCENT_AND_SEMANTIC_TOKENS: readonly CoreTokenDoc[] = [
  { token: "--accent", label: "Brand Accent", darkValue: "#5BA3C4", lightValue: "#2F6F8F", usage: "Primary CTA, active nav item, chart bars, focus ring", swatchClass: "bg-accent" },
  { token: "--accent-soft", label: "Accent Soft", darkValue: "rgba(91,163,196,0.14)", lightValue: "rgba(47,111,143,0.10)", usage: "Table hover, today column tint, icon circles", swatchClass: "bg-accent-soft" },
  { token: "--success", label: "Success", darkValue: "#45B08A", lightValue: "#2E8B6A", usage: "Status pills & dots (10% opacity tint)", swatchClass: "bg-success-dot" },
  { token: "--warning", label: "Warning", darkValue: "#D9A448", lightValue: "#C58A2B", usage: "Pending approval, slot hold warning pills", swatchClass: "bg-warning-dot" },
  { token: "--danger", label: "Danger", darkValue: "#DE6F69", lightValue: "#C2514B", usage: "Overdue, destructive actions, errors", swatchClass: "bg-danger-dot" },
];

export function getCampaignToken(colorId: CampaignColorId): CampaignPaletteToken {
  return CAMPAIGN_PALETTE[colorId - 1] ?? CAMPAIGN_PALETTE[0]!;
}
