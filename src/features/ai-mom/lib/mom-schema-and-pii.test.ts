import { describe, expect, it } from "vitest";
import {
  estimateDeepgramCostUsd,
  estimateGeminiCostUsd,
  formatSecondsToTimestamp,
  MomOutputSchema,
  momToMarkdown,
} from "./mom-schema";
import { redactPiiText } from "./pii-redactor";
import { resolveCampaignMomTemplate } from "./templates";
import { getAiMomProvider, MockMomProvider } from "../server/ai-provider";
import { exportMomToDocx, exportMomToPdf } from "../server/exporters";

describe("MoM JSON Schema, PII Redaction, Templates & Exporters", () => {
  it("validates structured MoM JSON output strictly", () => {
    const valid = MomOutputSchema.safeParse({
      summary:
        "Discussed Q3 enterprise rollout of DemandFlow Connect for 15 sales reps with Google Calendar sync.",
      keyPoints: ["Prospect wants to cut 22% no-show rate"],
      decisions: ["Run a 15-rep pilot starting in 3 weeks"],
      actionItems: [
        {
          title: "Send security compliance brief",
          owner: "Arjun Mehta",
          dueDate: "2026-12-12",
        },
      ],
      objections: ["InfoSec review needed for 90-day data retention"],
      nextSteps: ["Schedule VP RevOps technical review next Tuesday"],
      salesSignals: {
        budget: "$18,000/yr approved",
        timeline: "3 weeks",
        decisionMaker: "VP of Revenue Operations",
        sentiment: "POSITIVE",
      },
    });

    expect(valid.success).toBe(true);

    const invalidSentiment = MomOutputSchema.safeParse({
      summary: "Too short",
      keyPoints: [],
      decisions: [],
      actionItems: [{ title: "Bad date", owner: "Rep", dueDate: "tomorrow" }],
      objections: [],
      nextSteps: [],
      salesSignals: {
        budget: "",
        timeline: "",
        decisionMaker: "",
        sentiment: "AMAZING",
      },
    });

    expect(invalidSentiment.success).toBe(false);
  });

  it("scrubs emails, phone numbers, card numbers, and IDs deterministically", () => {
    const raw =
      "Reach Maya at maya.patel@acmecorp.com or +91 98201 44510. Card 4532 1488 0343 6467 and PAN ABCDE1234F.";
    const redacted = redactPiiText(raw);

    expect(redacted).not.toContain("maya.patel@acmecorp.com");
    expect(redacted).not.toContain("98201");
    expect(redacted).not.toContain("4532");
    expect(redacted).not.toContain("ABCDE1234F");
    expect(redacted).toContain("[REDACTED_EMAIL]");
    expect(redacted).toContain("[REDACTED_PHONE]");
    expect(redacted).toContain("[REDACTED_CARD]");
    expect(redacted).toContain("[REDACTED_ID]");
  });

  it("estimates Deepgram & Gemini usage costs and formats MM:SS timestamps", () => {
    expect(estimateDeepgramCostUsd(600)).toBeCloseTo(0.043, 4);
    expect(estimateGeminiCostUsd(10_000, 1_000)).toBeCloseTo(0.0021, 5);
    expect(formatSecondsToTimestamp(0)).toBe("00:00");
    expect(formatSecondsToTimestamp(125)).toBe("02:05");
  });

  it("resolves campaign MoM templates with custom manager overrides", () => {
    const resolved = resolveCampaignMomTemplate("DEMO", {
      label: "Enterprise Security Demo",
      focusAreas: ["SSO & Audit Logs", "Pilot Success KPIs"],
      customInstructions: "Focus heavily on InfoSec sign-off criteria.",
    });

    expect(resolved.preset).toBe("DEMO");
    expect(resolved.config.label).toBe("Enterprise Security Demo");
    expect(resolved.config.focusAreas).toEqual([
      "SSO & Audit Logs",
      "Pilot Success KPIs",
    ]);
  });

  it("supports swappable AiMomProvider and produces valid PDF & DOCX buffers", async () => {
    const provider = getAiMomProvider("mock");
    expect(provider).toBeInstanceOf(MockMomProvider);

    const { preset, config } = resolveCampaignMomTemplate("DISCOVERY", null);
    const result = await provider.generateMom({
      aiConsentGranted: true,
      piiRedactionEnabled: true,
      transcriptText:
        "Arjun: Budget kitna hai? Maya: $18,000 approved for Q3 pilot, need privacy & PII redaction.",
      hostName: "Arjun Mehta",
      contactName: "Maya Patel",
      contactCompany: "Acme Cloud",
      campaignName: "Q3 SaaS Outbound",
      meetingDateIso: "2026-12-08T10:00:00.000Z",
      templatePreset: preset,
      templateConfig: config,
    });

    expect(MomOutputSchema.safeParse(result.mom).success).toBe(true);

    const exportDoc = {
      orgName: "TaRaj Global",
      meetingTitle: "Q3 SaaS Outbound — Maya Patel",
      meetingDateLabel: "Dec 8, 2026 · 3:30 PM IST",
      hostName: "Arjun Mehta",
      contactName: "Maya Patel",
      contactCompany: "Acme Cloud",
      campaignName: "Q3 SaaS Outbound",
      templateUsed: "DISCOVERY — B2B Discovery Call",
      summary: result.mom.summary,
      keyPoints: result.mom.keyPoints,
      decisions: result.mom.decisions,
      objections: result.mom.objections,
      nextSteps: result.mom.nextSteps,
      salesSignals: result.mom.salesSignals,
      actionItems: result.mom.actionItems.map((a) => ({
        title: a.title,
        ownerName: a.owner,
        dueDate: a.dueDate,
        completed: false,
      })),
    };

    const md = momToMarkdown(exportDoc);
    expect(md).toContain("## Executive Summary");
    expect(md).toContain("## Sales Signals");

    const pdfBuf = await exportMomToPdf(exportDoc);
    expect(pdfBuf.subarray(0, 5).toString("utf8")).toBe("%PDF-");

    const docxBuf = await exportMomToDocx(exportDoc);
    expect(docxBuf.subarray(0, 2).toString("utf8")).toBe("PK");
  });
});
