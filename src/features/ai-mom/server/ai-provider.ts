import {
  assertAiConsentGranted,
  estimateGeminiCostUsd,
  LiveAssistOutputSchema,
  MomOutputSchema,
  type LiveAssistOutput,
  type MomOutput,
} from "../lib/mom-schema";
import { redactPiiText } from "../lib/pii-redactor";
import type { MomTemplateConfig, MomTemplatePreset } from "../lib/templates";

export interface GenerateMomInput {
  aiConsentGranted: boolean;
  piiRedactionEnabled: boolean;
  transcriptText: string;
  hostName: string;
  contactName: string;
  contactCompany?: string | null;
  campaignName?: string | null;
  meetingDateIso: string;
  templatePreset: MomTemplatePreset;
  templateConfig: MomTemplateConfig;
}

export interface AiUsageMetrics {
  provider: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  estimatedCostUsd: number;
}

export interface GenerateMomResult {
  mom: MomOutput;
  usage: AiUsageMetrics;
}

export interface GenerateLiveAssistInput {
  aiConsentGranted: boolean;
  piiRedactionEnabled: boolean;
  recentLines: string[];
  hostName: string;
  contactName: string;
  contactCompany?: string | null;
  campaignName?: string | null;
  templatePreset: MomTemplatePreset;
  templateConfig: MomTemplateConfig;
}

export interface GenerateLiveAssistResult {
  assist: LiveAssistOutput;
  usage: AiUsageMetrics;
}

/**
 * Swappable AI provider interface so Gemini can be replaced with OpenAI,
 * Anthropic, or a custom enterprise LLM without touching callers.
 */
export interface AiMomProvider {
  readonly name: string;
  readonly model: string;
  generateMom(input: GenerateMomInput): Promise<GenerateMomResult>;
  generateLiveAssist(
    input: GenerateLiveAssistInput,
  ): Promise<GenerateLiveAssistResult>;
}

function addDaysIso(baseIso: string, days: number): string {
  const d = new Date(baseIso);
  if (Number.isNaN(d.getTime())) {
    const now = new Date();
    now.setUTCDate(now.getUTCDate() + days);
    return now.toISOString().slice(0, 10);
  }
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function buildMomPrompt(input: GenerateMomInput, safeTranscript: string): string {
  return [
    `You are an enterprise B2B sales analyst generating structured Minutes of Meeting (MoM) for DemandFlow Connect.`,
    `The transcript may contain English, Hindi, or Hinglish. Write clean, concise business English.`,
    `Template Preset: ${input.templatePreset} (${input.templateConfig.label})`,
    `Focus Areas:\n${input.templateConfig.focusAreas.map((f) => `- ${f}`).join("\n")}`,
    `Custom Instructions: ${input.templateConfig.customInstructions}`,
    ``,
    `Meeting Context:`,
    `- Host: ${input.hostName}`,
    `- Attendee: ${input.contactName}${input.contactCompany ? ` (${input.contactCompany})` : ""}`,
    `- Campaign: ${input.campaignName || "Direct Meeting"}`,
    `- Meeting Date (UTC): ${input.meetingDateIso.slice(0, 10)}`,
    ``,
    `Return ONLY valid JSON matching this exact shape (no markdown code fences):`,
    `{`,
    `  "summary": "2-4 sentence executive summary",`,
    `  "keyPoints": ["bullet 1", "bullet 2"],`,
    `  "decisions": ["decision 1"],`,
    `  "actionItems": [{ "title": "concrete task", "owner": "person name", "dueDate": "YYYY-MM-DD or null" }],`,
    `  "objections": ["objection or risk raised"],`,
    `  "nextSteps": ["next milestone"],`,
    `  "salesSignals": {`,
    `    "budget": "stated budget or Unknown",`,
    `    "timeline": "target timeline or Unknown",`,
    `    "decisionMaker": "decision maker / stakeholders mentioned",`,
    `    "sentiment": "POSITIVE" | "NEUTRAL" | "CAUTIOUS" | "NEGATIVE"`,
    `  }`,
    `}`,
    ``,
    `Transcript:`,
    safeTranscript.slice(0, 28000),
  ].join("\n");
}

function buildLiveAssistPrompt(
  input: GenerateLiveAssistInput,
  safeLines: string[],
): string {
  return [
    `You are a private real-time sales copilot assisting the HOST (${input.hostName}) during a live meeting with ${input.contactName}${input.contactCompany ? ` from ${input.contactCompany}` : ""}.`,
    `Template: ${input.templatePreset} (${input.templateConfig.label}).`,
    `Focus Areas: ${input.templateConfig.focusAreas.join("; ")}.`,
    `Return ONLY valid JSON matching:`,
    `{`,
    `  "rollingNotes": ["concise bullet capturing key facts discussed so far"],`,
    `  "suggestedQuestions": ["sharp follow-up question host can ask right now"],`,
    `  "sentiment": "POSITIVE" | "NEUTRAL" | "CAUTIOUS" | "NEGATIVE"`,
    `}`,
    ``,
    `Recent live transcript / chat context:`,
    safeLines.length > 0
      ? safeLines.join("\n").slice(0, 8000)
      : "Call just started — suggest high-impact opening discovery questions.",
  ].join("\n");
}

function stripJsonFences(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith("```")) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();
  }
  return trimmed;
}

export class MockMomProvider implements AiMomProvider {
  public readonly name = "mock";
  public readonly model = "demandflow-mock-v1";

  async generateMom(input: GenerateMomInput): Promise<GenerateMomResult> {
    assertAiConsentGranted(input.aiConsentGranted, "AI MoM generation");

    const safeTranscript = input.piiRedactionEnabled
      ? redactPiiText(input.transcriptText)
      : input.transcriptText;

    const lower = safeTranscript.toLowerCase();
    const mentionsBudget =
      lower.includes("budget") || lower.includes("$") || lower.includes("18,000");
    const mentionsSecurity =
      lower.includes("privacy") ||
      lower.includes("infosec") ||
      lower.includes("pii") ||
      lower.includes("retention");
    const companyLabel = input.contactCompany || "the buyer's organization";

    const mom = MomOutputSchema.parse({
      summary: `${input.hostName} met with ${input.contactName} (${companyLabel}) under the ${input.templateConfig.label} format to address manual meeting scheduling overhead, reduce prospect no-shows, and evaluate DemandFlow Connect for a 15-rep pilot.`,
      keyPoints: [
        `${companyLabel} currently coordinates calendar invites manually across reps and wants to cut no-show rates with automated reminders and calendar sync.`,
        `Aligned on unifying booking, native LiveKit video rooms, and automated post-call Minutes of Meeting under one workspace.`,
        `Reviewed privacy controls including explicit per-meeting consent, configurable retention windows, and optional PII redaction.`,
        `Evaluated against the ${input.templatePreset} checklist (${input.templateConfig.focusAreas[0] ?? "qualification & next steps"}).`,
      ],
      decisions: [
        "Proceed toward a 15-rep pilot scoped for rollout within 3 weeks.",
        "Include the VP of Revenue Operations in next Tuesday's technical review.",
      ],
      actionItems: [
        {
          title:
            "Share security & PII redaction compliance brief along with pilot pricing proposal",
          owner: input.hostName,
          dueDate: addDaysIso(input.meetingDateIso, 2),
        },
        {
          title: "Provision sandbox workspace credentials for 15-rep pilot team",
          owner: input.hostName,
          dueDate: addDaysIso(input.meetingDateIso, 3),
        },
        {
          title:
            "Confirm Tuesday technical review invite with VP of Revenue Operations and InfoSec lead",
          owner: input.contactName,
          dueDate: addDaysIso(input.meetingDateIso, 4),
        },
      ],
      objections: mentionsSecurity
        ? [
            "InfoSec review required on PII redaction and 90-day data retention enforcement before full production rollout.",
          ]
        : [
            "Team adoption speed across existing reps transitioning from manual calendar workflows.",
          ],
      nextSteps: [
        "Send security brief, pilot proposal, and sandbox login before Friday.",
        "Host technical & InfoSec alignment session next Tuesday with VP of Revenue Operations.",
      ],
      salesSignals: {
        budget: mentionsBudget
          ? "$18,000 annual budget approved for Q3"
          : "Exploring pilot pricing options",
        timeline: "Pilot kickoff targeted within 3 weeks",
        decisionMaker: `${input.contactName} + VP of Revenue Operations (InfoSec sign-off)`,
        sentiment: "POSITIVE",
      },
    });

    return {
      mom,
      usage: {
        provider: this.name,
        model: this.model,
        inputTokens: Math.max(120, Math.round(safeTranscript.length / 4)),
        outputTokens: 340,
        estimatedCostUsd: 0,
      },
    };
  }

  async generateLiveAssist(
    input: GenerateLiveAssistInput,
  ): Promise<GenerateLiveAssistResult> {
    assertAiConsentGranted(input.aiConsentGranted, "Live AI Assist");

    const safeLines = input.piiRedactionEnabled
      ? input.recentLines.map((l) => redactPiiText(l))
      : input.recentLines;
    const joined = safeLines.join(" ").toLowerCase();

    const rollingNotes: string[] = [
      `Call mode: ${input.templateConfig.label} with ${input.contactName}${input.contactCompany ? ` (${input.contactCompany})` : ""}.`,
      safeLines.length > 0
        ? `Latest context captured (${safeLines.length} live lines): ${(safeLines[safeLines.length - 1] ?? "").slice(0, 140)}`
        : "Waiting for live dialogue — focus on confirming pain points and decision timeline.",
    ];

    if (joined.includes("price") || joined.includes("budget")) {
      rollingNotes.push(
        "Commercial / budget topic surfaced — confirm annual vs pilot seat count.",
      );
    }
    if (
      joined.includes("security") ||
      joined.includes("privacy") ||
      joined.includes("pii")
    ) {
      rollingNotes.push(
        "Privacy/InfoSec requirement raised — highlight org retention & PII redaction toggles.",
      );
    }

    const suggestedQuestions =
      input.templatePreset === "DEMO"
        ? [
            "Which part of the live booking-to-MoM workflow would save your reps the most time this week?",
            "Who besides you needs to sign off on security and CRM handoff before pilot launch?",
            "What measurable target (show-up rate or booked meetings) defines a successful 30-day pilot?",
          ]
        : [
            "What is your current prospect no-show rate, and how are follow-up notes tracked today?",
            "Who owns budget approval and InfoSec sign-off for a Q3 pilot?",
            "If we provision a sandbox by Friday, which 10–15 reps would test it first?",
          ];

    const assist = LiveAssistOutputSchema.parse({
      rollingNotes,
      suggestedQuestions,
      sentiment: joined.includes("concern") || joined.includes("delay")
        ? "CAUTIOUS"
        : "POSITIVE",
    });

    return {
      assist,
      usage: {
        provider: this.name,
        model: this.model,
        inputTokens: Math.max(60, Math.round(joined.length / 4)),
        outputTokens: 140,
        estimatedCostUsd: 0,
      },
    };
  }
}

interface GeminiApiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
  usageMetadata?: {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
  };
}

export class GeminiMomProvider implements AiMomProvider {
  public readonly name = "gemini";
  public readonly model: string;
  private readonly apiKey: string;

  constructor(apiKey: string, model?: string) {
    this.apiKey = apiKey;
    this.model = model || process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
  }

  private async callGeminiJson(prompt: string): Promise<{
    parsed: unknown;
    inputTokens: number;
    outputTokens: number;
  }> {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(this.model)}:generateContent?key=${encodeURIComponent(this.apiKey)}`;
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: "application/json",
          temperature: 0.2,
        },
      }),
    });

    if (!response.ok) {
      const errBody = await response.text().catch(() => "Unknown Gemini error");
      throw new Error(`Gemini API failed (${response.status}): ${errBody}`);
    }

    const data = (await response.json()) as GeminiApiResponse;
    const rawText =
      data.candidates?.[0]?.content?.parts
        ?.map((p) => p.text ?? "")
        .join("") ?? "";

    if (!rawText.trim()) {
      throw new Error("Gemini API returned an empty response body.");
    }

    const parsed: unknown = JSON.parse(stripJsonFences(rawText));
    const inputTokens =
      data.usageMetadata?.promptTokenCount ?? Math.round(prompt.length / 4);
    const outputTokens =
      data.usageMetadata?.candidatesTokenCount ??
      Math.round(rawText.length / 4);

    return { parsed, inputTokens, outputTokens };
  }

  async generateMom(input: GenerateMomInput): Promise<GenerateMomResult> {
    assertAiConsentGranted(input.aiConsentGranted, "Gemini AI MoM generation");

    const safeTranscript = input.piiRedactionEnabled
      ? redactPiiText(input.transcriptText)
      : input.transcriptText;

    const prompt = buildMomPrompt(input, safeTranscript);
    const { parsed, inputTokens, outputTokens } =
      await this.callGeminiJson(prompt);
    const mom = MomOutputSchema.parse(parsed);

    return {
      mom,
      usage: {
        provider: this.name,
        model: this.model,
        inputTokens,
        outputTokens,
        estimatedCostUsd: estimateGeminiCostUsd(inputTokens, outputTokens),
      },
    };
  }

  async generateLiveAssist(
    input: GenerateLiveAssistInput,
  ): Promise<GenerateLiveAssistResult> {
    assertAiConsentGranted(input.aiConsentGranted, "Gemini Live AI Assist");

    const safeLines = input.piiRedactionEnabled
      ? input.recentLines.map((l) => redactPiiText(l))
      : input.recentLines;

    const prompt = buildLiveAssistPrompt(input, safeLines);
    const { parsed, inputTokens, outputTokens } =
      await this.callGeminiJson(prompt);
    const assist = LiveAssistOutputSchema.parse(parsed);

    return {
      assist,
      usage: {
        provider: this.name,
        model: this.model,
        inputTokens,
        outputTokens,
        estimatedCostUsd: estimateGeminiCostUsd(inputTokens, outputTokens),
      },
    };
  }
}

export function getAiMomProvider(overrideProvider?: string): AiMomProvider {
  const configured = (
    overrideProvider ||
    process.env.AI_MOM_PROVIDER ||
    "gemini"
  )
    .trim()
    .toLowerCase();

  if (configured === "mock") {
    return new MockMomProvider();
  }

  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  if (configured === "gemini" && geminiKey) {
    return new GeminiMomProvider(geminiKey);
  }

  // Automatic dev mock mode when GEMINI_API_KEY is missing
  return new MockMomProvider();
}
