import { z } from "zod";

export const TranscriptSegmentSchema = z.object({
  id: z.string().min(1),
  speakerId: z.string().min(1),
  speakerName: z.string().min(1),
  startSec: z.number().min(0),
  endSec: z.number().min(0),
  text: z.string().min(1),
  language: z.string().optional(),
});

export type TranscriptSegment = z.infer<typeof TranscriptSegmentSchema>;

export const SalesSentimentSchema = z.enum([
  "POSITIVE",
  "NEUTRAL",
  "CAUTIOUS",
  "NEGATIVE",
]);

export const SalesSignalsSchema = z.object({
  budget: z.string().min(1),
  timeline: z.string().min(1),
  decisionMaker: z.string().min(1),
  sentiment: SalesSentimentSchema,
});

export type SalesSignals = z.infer<typeof SalesSignalsSchema>;

export const MomActionItemSchema = z.object({
  title: z.string().min(1).max(300),
  owner: z.string().min(1).max(120),
  dueDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD date or null")
    .nullable()
    .optional()
    .transform((v) => v ?? null),
});

export type MomActionItemInput = z.infer<typeof MomActionItemSchema>;

export const MomOutputSchema = z.object({
  summary: z.string().min(10).max(4000),
  keyPoints: z.array(z.string().min(1)).min(1).max(20),
  decisions: z.array(z.string().min(1)).max(20),
  actionItems: z.array(MomActionItemSchema).max(25),
  objections: z.array(z.string().min(1)).max(20),
  nextSteps: z.array(z.string().min(1)).min(1).max(20),
  salesSignals: SalesSignalsSchema,
});

export type MomOutput = z.infer<typeof MomOutputSchema>;

export const LiveAssistOutputSchema = z.object({
  rollingNotes: z.array(z.string().min(1)).min(1).max(12),
  suggestedQuestions: z.array(z.string().min(1)).min(1).max(8),
  sentiment: SalesSentimentSchema,
});

export type LiveAssistOutput = z.infer<typeof LiveAssistOutputSchema>;

export class AiConsentRequiredError extends Error {
  public readonly statusCode = 403;
  public readonly code = "AI_CONSENT_REQUIRED";

  constructor(context?: string) {
    super(
      context
        ? `Explicit AI transcription/notes consent is required before ${context}.`
        : "Explicit AI transcription/notes consent is required before processing meeting data.",
    );
    this.name = "AiConsentRequiredError";
  }
}

/**
 * Hard privacy boundary: must be called before any recording, audio, or transcript
 * leaves DemandFlow Connect to Deepgram, Gemini, or any AI provider.
 */
export function assertAiConsentGranted(
  aiConsentGranted: boolean | null | undefined,
  context?: string,
): void {
  if (aiConsentGranted !== true) {
    throw new AiConsentRequiredError(context);
  }
}

/** Deepgram Nova-2 batch pricing (~$0.0043/min = $0.0000717/sec). */
export function estimateDeepgramCostUsd(audioSeconds: number): number {
  const safeSeconds = Math.max(0, audioSeconds);
  return Number(((safeSeconds / 60) * 0.0043).toFixed(6));
}

/** Gemini 2.5 Flash pricing (~$0.15/1M input tokens, $0.60/1M output tokens). */
export function estimateGeminiCostUsd(
  inputTokens: number,
  outputTokens: number,
): number {
  const safeIn = Math.max(0, inputTokens);
  const safeOut = Math.max(0, outputTokens);
  const cost = (safeIn / 1_000_000) * 0.15 + (safeOut / 1_000_000) * 0.6;
  return Number(cost.toFixed(6));
}

export function formatSecondsToTimestamp(totalSec: number): string {
  const clamped = Math.max(0, Math.floor(totalSec));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export interface MomExportDocument {
  orgName: string;
  meetingTitle: string;
  meetingDateLabel: string;
  hostName: string;
  contactName: string;
  contactCompany?: string | null;
  campaignName?: string | null;
  templateUsed: string;
  summary: string;
  keyPoints: string[];
  decisions: string[];
  objections: string[];
  nextSteps: string[];
  salesSignals: SalesSignals;
  actionItems: Array<{
    title: string;
    ownerName: string;
    dueDate: string | null;
    completed: boolean;
  }>;
}

export function momToMarkdown(doc: MomExportDocument): string {
  const lines: string[] = [
    `# Minutes of Meeting — ${doc.meetingTitle}`,
    "",
    `- **Workspace**: ${doc.orgName}`,
    `- **Date**: ${doc.meetingDateLabel}`,
    `- **Host**: ${doc.hostName}`,
    `- **Attendee**: ${doc.contactName}${doc.contactCompany ? ` (${doc.contactCompany})` : ""}`,
    ...(doc.campaignName ? [`- **Campaign**: ${doc.campaignName}`] : []),
    `- **Template**: ${doc.templateUsed}`,
    "",
    "## Executive Summary",
    doc.summary,
    "",
    "## Key Discussion Points",
    ...doc.keyPoints.map((p) => `- ${p}`),
    "",
    "## Decisions",
    ...(doc.decisions.length > 0
      ? doc.decisions.map((d) => `- ${d}`)
      : ["- No formal decisions recorded."]),
    "",
    "## Action Items",
    ...(doc.actionItems.length > 0
      ? doc.actionItems.map(
          (item) =>
            `- [${item.completed ? "x" : " "}] ${item.title} — **${item.ownerName}**${item.dueDate ? ` (Due: ${item.dueDate})` : ""}`,
        )
      : ["- No action items recorded."]),
    "",
    "## Objections & Risks",
    ...(doc.objections.length > 0
      ? doc.objections.map((o) => `- ${o}`)
      : ["- None noted."]),
    "",
    "## Next Steps",
    ...doc.nextSteps.map((s) => `- ${s}`),
    "",
    "## Sales Signals",
    `- **Budget**: ${doc.salesSignals.budget}`,
    `- **Timeline**: ${doc.salesSignals.timeline}`,
    `- **Decision Maker**: ${doc.salesSignals.decisionMaker}`,
    `- **Sentiment**: ${doc.salesSignals.sentiment}`,
  ];
  return lines.join("\n");
}
