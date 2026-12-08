export type MomTemplatePreset = "DISCOVERY" | "DEMO" | "EXECUTIVE" | "CUSTOM";

export interface MomTemplateConfig {
  label: string;
  focusAreas: string[];
  customInstructions: string;
}

export const DEFAULT_MOM_TEMPLATES: Record<MomTemplatePreset, MomTemplateConfig> =
  {
    DISCOVERY: {
      label: "B2B Discovery Call",
      focusAreas: [
        "Current workflow bottlenecks & pain points",
        "Qualification signals (budget, timeline, decision-maker)",
        "Existing tools, CRM stack & integration needs",
        "Agreed next milestone (demo or technical deep dive)",
      ],
      customInstructions:
        "Prioritize buyer pain points, qualification gaps, and concrete next steps with owners and target dates. Preserve Hinglish/English business terms cleanly in concise professional English.",
    },
    DEMO: {
      label: "Product Demo & Walkthrough",
      focusAreas: [
        "Features demonstrated & strongest positive reactions",
        "Technical questions, security/compliance concerns, and objections",
        "Pilot / proof-of-concept scope & success criteria",
        "Pricing, procurement & rollout timeline",
      ],
      customInstructions:
        "Highlight which product capabilities resonated, surface every technical or pricing objection clearly, and capture concrete follow-up deliverables for the sales engineer and buyer.",
    },
    EXECUTIVE: {
      label: "Executive Alignment / QBR",
      focusAreas: [
        "Strategic ROI & KPI targets",
        "Commercial terms, legal & procurement blockers",
        "Executive sponsor alignment & sign-off timeline",
        "Escalations & mutual action plan",
      ],
      customInstructions:
        "Keep the summary executive-ready (3-4 crisp sentences). Emphasize measurable business outcomes, formal decisions, and sign-off milestones.",
    },
    CUSTOM: {
      label: "Custom Campaign Template",
      focusAreas: [
        "Core meeting objectives",
        "Key decisions & commitments",
        "Action items & risk flags",
      ],
      customInstructions:
        "Follow the campaign manager's custom instructions below carefully while adhering strictly to the structured MoM JSON schema.",
    },
  };

export function resolveCampaignMomTemplate(
  templateType?: string | null,
  rawConfig?: unknown,
): { preset: MomTemplatePreset; config: MomTemplateConfig } {
  const validPreset: MomTemplatePreset =
    templateType === "DEMO" ||
    templateType === "EXECUTIVE" ||
    templateType === "CUSTOM"
      ? templateType
      : "DISCOVERY";

  const defaults = DEFAULT_MOM_TEMPLATES[validPreset];
  if (!rawConfig || typeof rawConfig !== "object") {
    return { preset: validPreset, config: defaults };
  }

  const record = rawConfig as Record<string, unknown>;
  const label =
    typeof record.label === "string" && record.label.trim().length > 0
      ? record.label.trim()
      : defaults.label;

  const focusAreas = Array.isArray(record.focusAreas)
    ? record.focusAreas
        .filter((item): item is string => typeof item === "string")
        .map((s) => s.trim())
        .filter(Boolean)
    : defaults.focusAreas;

  const customInstructions =
    typeof record.customInstructions === "string" &&
    record.customInstructions.trim().length > 0
      ? record.customInstructions.trim()
      : defaults.customInstructions;

  return {
    preset: validPreset,
    config: {
      label,
      focusAreas: focusAreas.length > 0 ? focusAreas : defaults.focusAreas,
      customInstructions,
    },
  };
}
