import fs from "node:fs/promises";
import path from "node:path";
import {
  assertAiConsentGranted,
  estimateDeepgramCostUsd,
  type TranscriptSegment,
} from "../lib/mom-schema";
import { redactPiiText, redactTranscriptSegments } from "../lib/pii-redactor";

export interface TranscribeRecordingInput {
  aiConsentGranted: boolean;
  hostName: string;
  contactName: string;
  contactCompany?: string | null;
  campaignName?: string | null;
  recordingUrl?: string | null;
  storageKey?: string | null;
  mimeType?: string | null;
  durationSec?: number | null;
  piiRedactionEnabled: boolean;
}

export interface TranscriptionResult {
  provider: "deepgram" | "mock";
  language: string;
  piiRedacted: boolean;
  speakerMap: Record<string, string>;
  segments: TranscriptSegment[];
  fullText: string;
  durationSec: number;
  estimatedCostUsd: number;
}

interface DeepgramUtterance {
  speaker?: number;
  start?: number;
  end?: number;
  transcript?: string;
}

interface DeepgramResponse {
  metadata?: {
    duration?: number;
  };
  results?: {
    channels?: Array<{
      detected_language?: string;
      alternatives?: Array<{
        transcript?: string;
      }>;
    }>;
    utterances?: DeepgramUtterance[];
  };
}

function mapSpeakerName(
  speakerIndex: number,
  hostName: string,
  contactName: string,
): string {
  if (speakerIndex === 0) return hostName;
  if (speakerIndex === 1) return contactName;
  return `Participant ${speakerIndex + 1}`;
}

function buildMockTranscript(
  input: TranscribeRecordingInput,
): TranscriptionResult {
  const host = input.hostName || "Account Executive";
  const prospect = input.contactName || "Prospect";
  const company = input.contactCompany || "your team";
  const topic = input.campaignName || "DemandFlow Connect rollout";

  const rawSegments: TranscriptSegment[] = [
    {
      id: "seg-1",
      speakerId: "0",
      speakerName: host,
      startSec: 4,
      endSec: 18,
      language: "en-IN",
      text: `Hi ${prospect}, thanks for joining today! Aaj hum ${topic} aur aapke current scheduling workflow ke challenges discuss karenge.`,
    },
    {
      id: "seg-2",
      speakerId: "1",
      speakerName: prospect,
      startSec: 19,
      endSec: 39,
      language: "en-IN",
      text: `Thanks ${host}. Honestly ${company} mein abhi 45 reps manually calendar invites bhej rahe hain, aur no-show rate around 22% hai. We need one platform for booking, video rooms, and automated MoM follow-ups.`,
    },
    {
      id: "seg-3",
      speakerId: "0",
      speakerName: host,
      startSec: 40,
      endSec: 61,
      language: "en-IN",
      text: `Makes complete sense. With DemandFlow Connect, your agents get live round-robin slot holds, Google Calendar two-way sync, and instant AI Minutes of Meeting right after the call. What timeline are you targeting for rollout?`,
    },
    {
      id: "seg-4",
      speakerId: "1",
      speakerName: prospect,
      startSec: 62,
      endSec: 86,
      language: "en-IN",
      text: `Budget approved hai around $18,000 annually for Q3, aur hum next 3 weeks mein pilot start karna chahte hain with 15 reps. One concern is data privacy — humara InfoSec team PII redaction aur 90-day retention audit karega.`,
    },
    {
      id: "seg-5",
      speakerId: "0",
      speakerName: host,
      startSec: 87,
      endSec: 112,
      language: "en-IN",
      text: `Great question. Every organization can enforce PII redaction, configurable retention windows, and strict per-meeting consent before any audio is transcribed. Main kal tak security brief aur pilot pricing proposal share kar dunga — you can also loop me in at sales-ops@tarajglobal.io or +91 98201 44510.`,
    },
    {
      id: "seg-6",
      speakerId: "1",
      speakerName: prospect,
      startSec: 113,
      endSec: 132,
      language: "en-IN",
      text: `Perfect! Let's lock a technical review with our VP of Revenue Operations next Tuesday. Send over the proposal and sandbox credentials by Friday.`,
    },
  ];

  const segments = input.piiRedactionEnabled
    ? redactTranscriptSegments(rawSegments)
    : rawSegments;

  const fullText = segments
    .map((s) => `${s.speakerName}: ${s.text}`)
    .join("\n");

  const durationSec = Math.max(input.durationSec ?? 135, 135);

  return {
    provider: "mock",
    language: "en-IN (EN+HI)",
    piiRedacted: input.piiRedactionEnabled,
    speakerMap: {
      "0": host,
      "1": prospect,
    },
    segments,
    fullText,
    durationSec,
    estimatedCostUsd: 0,
  };
}

async function resolveAudioBuffer(
  input: TranscribeRecordingInput,
): Promise<{ buffer: Buffer; contentType: string } | null> {
  if (input.storageKey) {
    const storageRoot = path.resolve(process.cwd(), "storage");
    const safePath = path.resolve(storageRoot, input.storageKey);
    if (safePath.startsWith(storageRoot)) {
      try {
        const stat = await fs.stat(safePath);
        // Local dev synthetic metadata placeholders are tiny text/json files
        if (stat.size >= 4096) {
          const buffer = await fs.readFile(safePath);
          return {
            buffer,
            contentType: input.mimeType || "audio/mp4",
          };
        }
      } catch {
        // File not on disk; fall back to remote URL or dev mock
      }
    }
  }

  if (
    input.recordingUrl &&
    (input.recordingUrl.startsWith("https://") ||
      input.recordingUrl.startsWith("http://"))
  ) {
    try {
      const res = await fetch(input.recordingUrl);
      if (res.ok) {
        const arrayBuf = await res.arrayBuffer();
        if (arrayBuf.byteLength >= 4096) {
          return {
            buffer: Buffer.from(arrayBuf),
            contentType:
              res.headers.get("content-type") || input.mimeType || "audio/mp4",
          };
        }
      }
    } catch {
      // Fall back cleanly if remote URL isn't reachable
    }
  }

  return null;
}

/**
 * Transcribes a meeting recording via Deepgram Nova-2 (diarized, English + Hindi/Hinglish)
 * or automatic deterministic Dev Mock when DEEPGRAM_API_KEY is missing or no real media exists.
 * ALWAYS enforces explicit consent first.
 */
export async function transcribeRecording(
  input: TranscribeRecordingInput,
): Promise<TranscriptionResult> {
  assertAiConsentGranted(input.aiConsentGranted, "Deepgram transcription");

  const apiKey = process.env.DEEPGRAM_API_KEY?.trim();
  if (!apiKey) {
    return buildMockTranscript(input);
  }

  const audio = await resolveAudioBuffer(input);
  if (!audio) {
    // Dev recordings without an S3 MP4 media file fall back gracefully to mock
    return buildMockTranscript(input);
  }

  const params = new URLSearchParams({
    model: "nova-2",
    diarize: "true",
    smart_format: "true",
    utterances: "true",
    punctuate: "true",
    language: "multi",
  });

  if (input.piiRedactionEnabled) {
    params.append("redact", "pci");
    params.append("redact", "pii");
  }

  const response = await fetch(
    `https://api.deepgram.com/v1/listen?${params.toString()}`,
    {
      method: "POST",
      headers: {
        Authorization: `Token ${apiKey}`,
        "Content-Type": audio.contentType,
      },
      body: new Uint8Array(audio.buffer),
    },
  );

  if (!response.ok) {
    const errText = await response.text().catch(() => "Unknown Deepgram error");
    throw new Error(`Deepgram API failed (${response.status}): ${errText}`);
  }

  const json = (await response.json()) as DeepgramResponse;
  const utterances = json.results?.utterances ?? [];
  const speakerMap: Record<string, string> = {};

  let segments: TranscriptSegment[] = utterances
    .filter((u) => typeof u.transcript === "string" && u.transcript.trim())
    .map((u, idx) => {
      const spkIdx = typeof u.speaker === "number" ? u.speaker : idx % 2;
      const speakerId = String(spkIdx);
      const speakerName = mapSpeakerName(
        spkIdx,
        input.hostName,
        input.contactName,
      );
      speakerMap[speakerId] = speakerName;
      return {
        id: `dg-${idx + 1}`,
        speakerId,
        speakerName,
        startSec: Math.max(0, Math.round(u.start ?? 0)),
        endSec: Math.max(0, Math.round(u.end ?? (u.start ?? 0) + 2)),
        text: u.transcript!.trim(),
      };
    });

  if (segments.length === 0) {
    const fallbackText =
      json.results?.channels?.[0]?.alternatives?.[0]?.transcript?.trim() || "";
    if (fallbackText) {
      speakerMap["0"] = input.hostName;
      segments = [
        {
          id: "dg-1",
          speakerId: "0",
          speakerName: input.hostName,
          startSec: 0,
          endSec: Math.round(json.metadata?.duration ?? input.durationSec ?? 30),
          text: fallbackText,
        },
      ];
    } else {
      return buildMockTranscript(input);
    }
  }

  if (input.piiRedactionEnabled) {
    segments = redactTranscriptSegments(segments);
  }

  const fullText = segments
    .map((s) => `${s.speakerName}: ${s.text}`)
    .join("\n");
  const safeFullText = input.piiRedactionEnabled
    ? redactPiiText(fullText)
    : fullText;
  const durationSec = Math.max(
    1,
    Math.round(json.metadata?.duration ?? input.durationSec ?? 60),
  );
  const detectedLanguage =
    json.results?.channels?.[0]?.detected_language || "en-IN";

  return {
    provider: "deepgram",
    language: detectedLanguage,
    piiRedacted: input.piiRedactionEnabled,
    speakerMap,
    segments,
    fullText: safeFullText,
    durationSec,
    estimatedCostUsd: estimateDeepgramCostUsd(durationSec),
  };
}
