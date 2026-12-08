import { describe, expect, it, vi } from "vitest";
import {
  AiConsentRequiredError,
  assertAiConsentGranted,
} from "../lib/mom-schema";
import { resolveCampaignMomTemplate } from "../lib/templates";
import { GeminiMomProvider, MockMomProvider } from "./ai-provider";
import { transcribeRecording } from "./deepgram-service";
import {
  assertHostOnlyLiveAssist,
  HostOnlyLiveAssistError,
} from "./notes-service";

describe("Privacy & Consent Gating — zero data sent to AI without consent", () => {
  it("assertAiConsentGranted throws AiConsentRequiredError (403) when false or nullish", () => {
    expect(() => assertAiConsentGranted(false, "transcription")).toThrow(
      AiConsentRequiredError,
    );
    expect(() => assertAiConsentGranted(undefined, "MoM")).toThrow(
      AiConsentRequiredError,
    );
    expect(() => assertAiConsentGranted(true, "MoM")).not.toThrow();
  });

  it("blocks Deepgram transcription completely when aiConsentGranted is false", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    await expect(
      transcribeRecording({
        aiConsentGranted: false,
        hostName: "Arjun Mehta",
        contactName: "Maya Patel",
        piiRedactionEnabled: false,
      }),
    ).rejects.toThrow(AiConsentRequiredError);

    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("blocks both Mock and Gemini MoM generation + Live AI Assist without consent", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const { preset, config } = resolveCampaignMomTemplate("DISCOVERY", null);
    const mockProvider = new MockMomProvider();
    const geminiProvider = new GeminiMomProvider("fake-test-key");

    await expect(
      mockProvider.generateMom({
        aiConsentGranted: false,
        piiRedactionEnabled: false,
        transcriptText: "Sensitive call transcript",
        hostName: "Arjun",
        contactName: "Maya",
        meetingDateIso: "2026-12-08T10:00:00.000Z",
        templatePreset: preset,
        templateConfig: config,
      }),
    ).rejects.toThrow(AiConsentRequiredError);

    await expect(
      geminiProvider.generateMom({
        aiConsentGranted: false,
        piiRedactionEnabled: false,
        transcriptText: "Sensitive call transcript",
        hostName: "Arjun",
        contactName: "Maya",
        meetingDateIso: "2026-12-08T10:00:00.000Z",
        templatePreset: preset,
        templateConfig: config,
      }),
    ).rejects.toThrow(AiConsentRequiredError);

    await expect(
      geminiProvider.generateLiveAssist({
        aiConsentGranted: false,
        piiRedactionEnabled: false,
        recentLines: ["Guest: What is your pricing?"],
        hostName: "Arjun",
        contactName: "Maya",
        templatePreset: preset,
        templateConfig: config,
      }),
    ).rejects.toThrow(AiConsentRequiredError);

    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("returns diarized EN+Hinglish mock transcript with PII redaction when consent is true", async () => {
    const result = await transcribeRecording({
      aiConsentGranted: true,
      hostName: "Arjun Mehta",
      contactName: "Maya Patel",
      contactCompany: "Acme Cloud",
      campaignName: "Q3 Outbound",
      piiRedactionEnabled: true,
    });

    expect(result.segments.length).toBeGreaterThanOrEqual(4);
    expect(result.speakerMap["0"]).toBe("Arjun Mehta");
    expect(result.speakerMap["1"]).toBe("Maya Patel");
    expect(result.piiRedacted).toBe(true);
    expect(result.fullText).toContain("[REDACTED_EMAIL]");
    expect(result.fullText).toContain("[REDACTED_PHONE]");
  });

  it("blocks Guest callers from Host-only Live AI Assist with 403", () => {
    expect(() => assertHostOnlyLiveAssist("GUEST")).toThrow(
      HostOnlyLiveAssistError,
    );
    expect(() => assertHostOnlyLiveAssist("HOST")).not.toThrow();
  });
});
