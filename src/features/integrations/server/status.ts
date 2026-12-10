import { isGoogleCalendarOAuthConfigured } from "@/features/calendar/server/google-client";
import { isResendConfigured } from "@/features/emails/server/mailer";
import { isTurnstileConfigured } from "@/features/public-booking/server/turnstile";
import {
  isLiveKitConfigured,
  isS3RecordingStorageConfigured,
} from "@/features/rooms/server/livekit-service";

export type IntegrationHealth = "live" | "pending" | "fallback";

export interface IntegrationStatusItem {
  id: string;
  name: string;
  category: string;
  status: IntegrationHealth;
  statusLabel: string;
  detail: string;
  degradationNote: string;
}

export function getOrgIntegrationsStatus(params?: {
  connectedCalendarsCount?: number;
  slackWebhookConfigured?: boolean;
}): IntegrationStatusItem[] {
  const googleAuthReady = Boolean(
    process.env.AUTH_GOOGLE_ID?.trim() && process.env.AUTH_GOOGLE_SECRET?.trim(),
  );
  const googleCalReady = isGoogleCalendarOAuthConfigured();
  const resendReady = isResendConfigured();
  const livekitReady = isLiveKitConfigured();
  const s3Ready = isS3RecordingStorageConfigured();
  const turnstileReady = isTurnstileConfigured();
  const deepgramReady = Boolean(process.env.DEEPGRAM_API_KEY?.trim());
  const geminiReady = Boolean(process.env.GEMINI_API_KEY?.trim());
  const sentryReady = Boolean(
    process.env.SENTRY_DSN?.trim() || process.env.NEXT_PUBLIC_SENTRY_DSN?.trim(),
  );
  const slackReady = Boolean(
    params?.slackWebhookConfigured || process.env.SLACK_WEBHOOK_URL?.trim(),
  );

  return [
    {
      id: "google-signin",
      name: "Google Workspace Sign-In",
      category: "Auth",
      status: googleAuthReady ? "live" : "pending",
      statusLabel: googleAuthReady ? "Live" : "Pending setup",
      detail: googleAuthReady
        ? "OAuth sign-in active. Publish GCP OAuth consent screen before onboarding external non-test users."
        : "Set AUTH_GOOGLE_ID and AUTH_GOOGLE_SECRET to enable Google Workspace login.",
      degradationNote: "Non-test users see a Testing-mode guidance notice if blocked by GCP.",
    },
    {
      id: "google-calendar",
      name: "Google Calendar Sync",
      category: "Scheduling",
      status:
        googleCalReady && (params?.connectedCalendarsCount ?? 0) > 0
          ? "live"
          : googleCalReady
            ? "fallback"
            : "pending",
      statusLabel:
        googleCalReady && (params?.connectedCalendarsCount ?? 0) > 0
          ? `Connected (${params?.connectedCalendarsCount})`
          : googleCalReady
            ? "Ready to connect"
            : "Pending setup",
      detail:
        "Requires Google Calendar API enabled in GCP and /api/integrations/google/callback (or /api/calendar/google/callback) redirect URI.",
      degradationNote:
        "Scheduling still works using campaign/rep working hours and internal bookings when disconnected.",
    },
    {
      id: "resend",
      name: "Resend Transactional Email",
      category: "Email",
      status: resendReady ? "live" : "pending",
      statusLabel: resendReady ? "Live" : "Pending setup",
      detail: resendReady
        ? `Sending via ${process.env.EMAIL_FROM || "configured sender"}. Verify domain SPF/DKIM in Resend.`
        : "Set RESEND_API_KEY and verify domain SPF/DKIM for EMAIL_FROM.",
      degradationNote:
        "Bookings, .ics downloads, and MoM approvals stay fully functional; email sending and magic links pause cleanly with in-app notices.",
    },
    {
      id: "livekit",
      name: "LiveKit Cloud Video Rooms",
      category: "Video",
      status: livekitReady ? "live" : "fallback",
      statusLabel: livekitReady ? "Live" : "Local preview",
      detail: livekitReady
        ? "WebRTC rooms, waiting lobby, chat, and host moderation active."
        : "Set LIVEKIT_URL, LIVEKIT_API_KEY, and LIVEKIT_API_SECRET for real WebRTC rooms.",
      degradationNote: "Room controls and lobby degrade to local preview mode when unset.",
    },
    {
      id: "s3-recordings",
      name: "S3 Recording Storage (Egress)",
      category: "Storage",
      status: s3Ready ? "live" : "pending",
      statusLabel: s3Ready ? "Live" : "Pending setup",
      detail: s3Ready
        ? "LiveKit Cloud Egress uploads MP4 recordings directly to S3-compatible storage."
        : "Set S3_BUCKET, S3_ACCESS_KEY, S3_SECRET_KEY (and optional S3_ENDPOINT/S3_REGION).",
      degradationNote:
        "Recording sessions log metadata safely without crashing serverless storage; cloud MP4 playback waits for S3 setup.",
    },
    {
      id: "turnstile",
      name: "Cloudflare Turnstile CAPTCHA",
      category: "Abuse guard",
      status: turnstileReady ? "live" : "fallback",
      statusLabel: turnstileReady ? "Live" : "Guard fallback",
      detail: turnstileReady
        ? "Public /meet booking forms require Turnstile verification."
        : "Set both NEXT_PUBLIC_TURNSTILE_SITE_KEY and TURNSTILE_SECRET_KEY.",
      degradationNote:
        "Honeypot, disposable-email validation, and IP rate-limiting remain active when Turnstile is unset.",
    },
    {
      id: "deepgram",
      name: "Deepgram Transcription",
      category: "AI",
      status: deepgramReady ? "live" : "fallback",
      statusLabel: deepgramReady ? "Live" : "Preview mode",
      detail: deepgramReady
        ? "Nova-2 diarized English + Hindi/Hinglish transcription configured."
        : "Set DEEPGRAM_API_KEY for live audio transcription.",
      degradationNote:
        "Clearly labels simulated preview transcripts when no recorded audio file is available.",
    },
    {
      id: "gemini",
      name: "Gemini AI Notes & Copilot",
      category: "AI",
      status: geminiReady ? "live" : "fallback",
      statusLabel: geminiReady ? "Live" : "Fallback mode",
      detail: geminiReady
        ? `Using ${process.env.GEMINI_MODEL || "gemini-3.5-flash"} for structured MoM and Host Live Assist.`
        : "Set GEMINI_API_KEY for live Gemini MoM generation.",
      degradationNote: "Consent-gated; falls back to deterministic template extraction when unset.",
    },
    {
      id: "sentry",
      name: "Sentry Error Monitoring",
      category: "Observability",
      status: sentryReady ? "live" : "pending",
      statusLabel: sentryReady ? "Live" : "Pending setup",
      detail: sentryReady
        ? "Client and server error envelope reporting enabled."
        : "Set SENTRY_DSN and NEXT_PUBLIC_SENTRY_DSN for production error tracking.",
      degradationNote: "Logs structured errors cleanly to Vercel runtime logs with zero overhead when unset.",
    },
    {
      id: "slack",
      name: "Slack Daily Digest",
      category: "Notifications",
      status: slackReady ? "live" : "pending",
      statusLabel: slackReady ? "Live" : "Optional",
      detail: slackReady
        ? "Incoming webhook configured for daily booking & overdue digests."
        : "Add a Slack webhook URL in Notifications below to enable digest alerts.",
      degradationNote: "In-app notification bell continues working without Slack.",
    },
  ];
}
