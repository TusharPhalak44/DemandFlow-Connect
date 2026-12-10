"use client";

import * as React from "react";
import {
  Check,
  CheckCircle2,
  ClipboardCopy,
  Download,
  Edit3,
  FileText,
  Film,
  Loader2,
  Mail,
  Plus,
  Search,
  ShieldCheck,
  ShieldOff,
  Sparkles,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import {
  formatSecondsToTimestamp,
  momToMarkdown,
  type SalesSignals,
  type TranscriptSegment,
} from "../lib/mom-schema";

export interface BookingNotesBundleDTO {
  bookingId: string;
  aiConsentGranted: boolean;
  aiConsentGrantedAt: string | null;
  piiRedactionEnabled: boolean;
  dataRetentionDays: number;
  templatePreset: string;
  recording: {
    id: string;
    status: string;
    storageProvider: string;
    mimeType: string;
    durationSec: number | null;
    transcriptStatus: string;
    downloadUrl: string;
  } | null;
  latestJob: {
    id: string;
    status: string;
    attempts: number;
    maxAttempts: number;
    lastError: string | null;
    updatedAt: string;
  } | null;
  transcript: {
    id: string;
    language: string;
    provider: string;
    piiRedacted: boolean;
    speakerMap: Record<string, string>;
    segments: TranscriptSegment[];
    fullText: string;
    durationSec: number | null;
    updatedAt: string;
  } | null;
  mom: {
    id: string;
    provider: string;
    model: string;
    templateUsed: string;
    summary: string;
    keyPoints: string[];
    decisions: string[];
    objections: string[];
    nextSteps: string[];
    salesSignals: SalesSignals;
    approvedAt: string | null;
    emailedAt: string | null;
    updatedAt: string;
  } | null;
  actionItems: Array<{
    id: string;
    title: string;
    ownerName: string;
    dueDate: string | null;
    completed: boolean;
    completedAt: string | null;
  }>;
  usage: {
    totalCostUsd: number;
    totalAudioSec: number;
    totalTokens: number;
  };
}

interface BookingNotesPanelProps {
  bookingId: string;
  canMutate: boolean;
  orgName?: string;
  meetingTitle: string;
  meetingDateLabel: string;
  hostName: string;
  contactName: string;
  contactCompany?: string | null;
  campaignName?: string | null;
  onMutated?: () => void;
}

const SENTIMENT_VARIANT: Record<
  SalesSignals["sentiment"],
  "success" | "neutral" | "warning" | "danger"
> = {
  POSITIVE: "success",
  NEUTRAL: "neutral",
  CAUTIOUS: "warning",
  NEGATIVE: "danger",
};

function linesToArray(text: string): string[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

export function BookingNotesPanel({
  bookingId,
  canMutate,
  orgName = "TaRaj Global",
  meetingTitle,
  meetingDateLabel,
  hostName,
  contactName,
  contactCompany,
  campaignName,
  onMutated,
}: BookingNotesPanelProps) {
  const { toast } = useToast();
  const [loading, setLoading] = React.useState(true);
  const [bundle, setBundle] = React.useState<BookingNotesBundleDTO | null>(
    null,
  );
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [busyAction, setBusyAction] = React.useState<string | null>(null);

  // Transcript search & synced playback
  const [searchQuery, setSearchQuery] = React.useState("");
  const [playbackSec, setPlaybackSec] = React.useState(0);
  const mediaRef = React.useRef<HTMLVideoElement | null>(null);

  // MoM edit mode
  const [editingMom, setEditingMom] = React.useState(false);
  const [draftSummary, setDraftSummary] = React.useState("");
  const [draftKeyPoints, setDraftKeyPoints] = React.useState("");
  const [draftDecisions, setDraftDecisions] = React.useState("");
  const [draftObjections, setDraftObjections] = React.useState("");
  const [draftNextSteps, setDraftNextSteps] = React.useState("");
  const [draftSignals, setDraftSignals] = React.useState<SalesSignals>({
    budget: "",
    timeline: "",
    decisionMaker: "",
    sentiment: "NEUTRAL",
  });

  // New action item
  const [newItemTitle, setNewItemTitle] = React.useState("");
  const [newItemOwner, setNewItemOwner] = React.useState(hostName);
  const [newItemDue, setNewItemDue] = React.useState("");
  const [copiedMd, setCopiedMd] = React.useState(false);

  const loadNotes = React.useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch(
        `/api/bookings/${encodeURIComponent(bookingId)}/notes`,
      );
      const data = (await res.json()) as BookingNotesBundleDTO & {
        error?: string;
      };
      if (!res.ok) {
        setErrorMsg(data.error ?? "Could not load AI notes.");
        return;
      }
      setBundle(data);
      if (data.mom) {
        setDraftSummary(data.mom.summary);
        setDraftKeyPoints(data.mom.keyPoints.join("\n"));
        setDraftDecisions(data.mom.decisions.join("\n"));
        setDraftObjections(data.mom.objections.join("\n"));
        setDraftNextSteps(data.mom.nextSteps.join("\n"));
        setDraftSignals(data.mom.salesSignals);
      }
    } finally {
      setLoading(false);
    }
  }, [bookingId]);

  React.useEffect(() => {
    setEditingMom(false);
    setSearchQuery("");
    setPlaybackSec(0);
    loadNotes();
  }, [loadNotes]);

  const handleToggleConsent = async (granted: boolean) => {
    setBusyAction("consent");
    setErrorMsg(null);
    try {
      const res = await fetch(
        `/api/bookings/${encodeURIComponent(bookingId)}/notes`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ aiConsentGranted: granted }),
        },
      );
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrorMsg(data.error ?? "Could not update AI consent.");
        return;
      }
      toast({
        tone: granted ? "success" : "default",
        title: granted ? "AI transcription consent granted" : "AI consent revoked",
        description: granted
          ? "You can now transcribe and generate Minutes of Meeting."
          : "Audio and transcripts will not be sent to AI providers.",
      });
      await loadNotes();
      onMutated?.();
    } finally {
      setBusyAction(null);
    }
  };

  const handleGenerateNotes = async (forceRegenerate = false) => {
    setBusyAction("generate");
    setErrorMsg(null);
    try {
      const res = await fetch(
        `/api/bookings/${encodeURIComponent(bookingId)}/notes/generate`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ forceRegenerateTranscript: forceRegenerate }),
        },
      );
      const data = (await res.json()) as BookingNotesBundleDTO & {
        error?: string;
      };
      if (!res.ok) {
        setErrorMsg(data.error ?? "Failed to generate AI notes.");
        return;
      }
      setBundle(data);
      if (data.mom) {
        setDraftSummary(data.mom.summary);
        setDraftKeyPoints(data.mom.keyPoints.join("\n"));
        setDraftDecisions(data.mom.decisions.join("\n"));
        setDraftObjections(data.mom.objections.join("\n"));
        setDraftNextSteps(data.mom.nextSteps.join("\n"));
        setDraftSignals(data.mom.salesSignals);
      }
      toast({
        tone: "success",
        title: "Transcript & AI MoM ready",
        description: `Generated via ${data.mom?.provider ?? "AI"} (${data.mom?.model ?? "default"}).`,
      });
      onMutated?.();
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveMom = async () => {
    setBusyAction("save-mom");
    setErrorMsg(null);
    try {
      const res = await fetch(
        `/api/bookings/${encodeURIComponent(bookingId)}/notes`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            summary: draftSummary.trim(),
            keyPoints: linesToArray(draftKeyPoints),
            decisions: linesToArray(draftDecisions),
            objections: linesToArray(draftObjections),
            nextSteps: linesToArray(draftNextSteps),
            salesSignals: draftSignals,
          }),
        },
      );
      const data = (await res.json()) as BookingNotesBundleDTO & {
        error?: string;
      };
      if (!res.ok) {
        setErrorMsg(data.error ?? "Failed to save edited MoM.");
        return;
      }
      setBundle(data);
      setEditingMom(false);
      toast({ tone: "success", title: "Minutes of Meeting saved" });
      onMutated?.();
    } finally {
      setBusyAction(null);
    }
  };

  const handleApproveAndEmail = async () => {
    setBusyAction("approve-email");
    setErrorMsg(null);
    try {
      const res = await fetch(
        `/api/bookings/${encodeURIComponent(bookingId)}/notes/approve-email`,
        { method: "POST" },
      );
      const data = (await res.json()) as {
        error?: string;
        emailDelivered?: boolean;
        notice?: string | null;
      };
      if (!res.ok) {
        setErrorMsg(data.error ?? "Could not approve MoM.");
        return;
      }
      if (data.emailDelivered) {
        toast({
          tone: "success",
          title: "MoM approved & emailed",
          description: `Sent branded summary & action items to ${contactName} and ${hostName}.`,
        });
      } else {
        toast({
          tone: "warning",
          title: "MoM approved · email paused",
          description:
            data.notice ??
            "Minutes approved. Email delivery is pending Resend setup — copy or export PDF/DOCX to share manually.",
        });
      }
      await loadNotes();
      onMutated?.();
    } finally {
      setBusyAction(null);
    }
  };

  const handleToggleActionItem = async (itemId: string, completed: boolean) => {
    const res = await fetch(
      `/api/bookings/${encodeURIComponent(bookingId)}/action-items/${encodeURIComponent(itemId)}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ completed }),
      },
    );
    if (!res.ok) {
      toast({ tone: "danger", title: "Could not update action item" });
      return;
    }
    setBundle((prev) =>
      prev
        ? {
            ...prev,
            actionItems: prev.actionItems.map((it) =>
              it.id === itemId ? { ...it, completed } : it,
            ),
          }
        : prev,
    );
    onMutated?.();
  };

  const handleAddActionItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItemTitle.trim() || !newItemOwner.trim()) return;
    setBusyAction("add-item");
    try {
      const res = await fetch(
        `/api/bookings/${encodeURIComponent(bookingId)}/action-items`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: newItemTitle.trim(),
            ownerName: newItemOwner.trim(),
            dueDate: newItemDue || null,
          }),
        },
      );
      const created = (await res.json()) as BookingNotesBundleDTO["actionItems"][number] & {
        error?: string;
      };
      if (!res.ok) {
        setErrorMsg(created.error ?? "Could not add action item.");
        return;
      }
      setBundle((prev) =>
        prev
          ? { ...prev, actionItems: [...prev.actionItems, created] }
          : prev,
      );
      setNewItemTitle("");
      setNewItemDue("");
      toast({ tone: "success", title: "Action item added" });
      onMutated?.();
    } finally {
      setBusyAction(null);
    }
  };

  const handleDeleteActionItem = async (itemId: string) => {
    const res = await fetch(
      `/api/bookings/${encodeURIComponent(bookingId)}/action-items/${encodeURIComponent(itemId)}`,
      { method: "DELETE" },
    );
    if (!res.ok) return;
    setBundle((prev) =>
      prev
        ? {
            ...prev,
            actionItems: prev.actionItems.filter((it) => it.id !== itemId),
          }
        : prev,
    );
    onMutated?.();
  };

  const handleSeek = (sec: number) => {
    setPlaybackSec(sec);
    if (mediaRef.current) {
      mediaRef.current.currentTime = sec;
      mediaRef.current.play().catch(() => null);
    }
  };

  const handleCopyMarkdown = async () => {
    if (!bundle?.mom) return;
    const md = momToMarkdown({
      orgName,
      meetingTitle,
      meetingDateLabel,
      hostName,
      contactName,
      contactCompany,
      campaignName,
      templateUsed: bundle.mom.templateUsed,
      summary: bundle.mom.summary,
      keyPoints: bundle.mom.keyPoints,
      decisions: bundle.mom.decisions,
      objections: bundle.mom.objections,
      nextSteps: bundle.mom.nextSteps,
      salesSignals: bundle.mom.salesSignals,
      actionItems: bundle.actionItems,
    });
    try {
      await navigator.clipboard.writeText(md);
      setCopiedMd(true);
      toast({ tone: "success", title: "Copied MoM as Markdown" });
      setTimeout(() => setCopiedMd(false), 2000);
    } catch {
      toast({ tone: "warning", title: "Could not access clipboard" });
    }
  };

  if (loading) {
    return (
      <div className="space-y-3">
        <div className="h-20 animate-pulse rounded-control bg-subtle/60" />
        <div className="h-36 animate-pulse rounded-control bg-subtle/60" />
        <div className="h-28 animate-pulse rounded-control bg-subtle/60" />
      </div>
    );
  }

  if (!bundle) {
    return (
      <div className="rounded-control border border-danger/40 bg-danger-soft/50 p-4 text-xs text-danger">
        {errorMsg ?? "Unable to load AI notes for this booking."}
      </div>
    );
  }

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredSegments = (bundle.transcript?.segments ?? []).filter((seg) => {
    if (!normalizedQuery) return true;
    return (
      seg.text.toLowerCase().includes(normalizedQuery) ||
      seg.speakerName.toLowerCase().includes(normalizedQuery)
    );
  });

  const maxDurationSec = Math.max(
    bundle.transcript?.durationSec ?? 0,
    bundle.recording?.durationSec ?? 0,
    135,
  );
  const isPlayableMedia = Boolean(
    bundle.recording &&
      (bundle.recording.mimeType.startsWith("video/") ||
        bundle.recording.mimeType.startsWith("audio/")),
  );

  return (
    <div className="space-y-4">
      {errorMsg && (
        <div
          role="alert"
          className="rounded-control border border-danger/40 bg-danger-soft/60 px-3 py-2 text-xs text-danger"
        >
          {errorMsg}
        </div>
      )}

      {/* Privacy & Consent Control Card */}
      <div
        className={cn(
          "rounded-control border p-3.5",
          bundle.aiConsentGranted
            ? "border-success/35 bg-success-soft/25"
            : "border-warning/40 bg-warning-soft/30",
        )}
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-start gap-2.5">
            {bundle.aiConsentGranted ? (
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-success" />
            ) : (
              <ShieldOff className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
            )}
            <div className="min-w-0">
              <div className="text-xs font-semibold text-fg-primary">
                {bundle.aiConsentGranted
                  ? "AI Transcription & MoM Consent Granted"
                  : "Consent Required Before AI Processing"}
              </div>
              <p className="mt-0.5 text-[11px] leading-relaxed text-fg-secondary">
                {bundle.aiConsentGranted
                  ? `Protected by ${bundle.dataRetentionDays}-day retention${bundle.piiRedactionEnabled ? " · PII redaction active" : ""}.`
                  : "No recording or transcript is ever sent to Deepgram or Gemini until consent is explicitly granted."}
              </p>
            </div>
          </div>

          {canMutate && (
            <Button
              size="sm"
              variant={bundle.aiConsentGranted ? "ghost" : "primary"}
              disabled={busyAction !== null}
              onClick={() => handleToggleConsent(!bundle.aiConsentGranted)}
            >
              {busyAction === "consent" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : bundle.aiConsentGranted ? (
                "Revoke consent"
              ) : (
                "Grant AI consent"
              )}
            </Button>
          )}
        </div>

        {canMutate && (
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border-subtle/70 pt-3">
            <Button
              size="sm"
              variant="primary"
              disabled={!bundle.aiConsentGranted || busyAction !== null}
              onClick={() => handleGenerateNotes(false)}
            >
              {busyAction === "generate" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              {bundle.mom ? "Regenerate AI MoM" : "Transcribe & Generate MoM"}
            </Button>
            <Badge variant="neutral" className="font-mono text-[10px]">
              Template: {bundle.templatePreset}
            </Badge>
            {bundle.piiRedactionEnabled && (
              <Badge variant="accent" className="text-[10px]">
                PII Redaction On
              </Badge>
            )}
          </div>
        )}
      </div>

      {/* Structured AI MoM Card */}
      {bundle.mom && (
        <div className="space-y-3 rounded-control border border-border-subtle bg-surface p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-[0.06em] text-fg-tertiary">
                Minutes of Meeting
              </span>
              <Badge variant="accent" className="text-[10px]">
                {bundle.mom.provider} · {bundle.mom.model}
              </Badge>
              {bundle.mom.approvedAt && (
                <Badge variant="success" className="text-[10px]">
                  <CheckCircle2 className="mr-1 h-3 w-3" />
                  Approved
                </Badge>
              )}
            </div>

            {canMutate && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setEditingMom((v) => !v)}
              >
                <Edit3 className="h-3.5 w-3.5" />
                {editingMom ? "Cancel edit" : "Edit MoM"}
              </Button>
            )}
          </div>

          {/* Export & Approval Toolbar */}
          <div className="flex flex-wrap items-center gap-1.5 border-y border-border-subtle py-2.5">
            {canMutate && (
              <Button
                size="sm"
                variant="primary"
                disabled={busyAction !== null}
                onClick={handleApproveAndEmail}
              >
                {busyAction === "approve-email" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Mail className="h-3.5 w-3.5" />
                )}
                {bundle.mom.emailedAt ? "Re-send MoM Email" : "Approve & Email"}
              </Button>
            )}
            <Button size="sm" variant="secondary" onClick={handleCopyMarkdown}>
              {copiedMd ? (
                <Check className="h-3.5 w-3.5 text-success" />
              ) : (
                <ClipboardCopy className="h-3.5 w-3.5" />
              )}
              Copy
            </Button>
            <Button size="sm" variant="secondary" asChild>
              <a
                href={`/api/bookings/${encodeURIComponent(bookingId)}/notes/export?format=pdf`}
                download
              >
                <Download className="h-3.5 w-3.5" />
                PDF
              </a>
            </Button>
            <Button size="sm" variant="secondary" asChild>
              <a
                href={`/api/bookings/${encodeURIComponent(bookingId)}/notes/export?format=docx`}
                download
              >
                <FileText className="h-3.5 w-3.5" />
                DOCX
              </a>
            </Button>
          </div>

          {/* Sales Signals Strip */}
          <div className="grid grid-cols-2 gap-2 rounded-control border border-border-subtle bg-subtle/40 p-2.5 text-xs">
            <div>
              <span className="text-[10px] uppercase tracking-wider text-fg-tertiary">
                Budget
              </span>
              {editingMom ? (
                <Input
                  value={draftSignals.budget}
                  onChange={(e) =>
                    setDraftSignals((s) => ({ ...s, budget: e.target.value }))
                  }
                  className="mt-1 h-7 text-xs"
                />
              ) : (
                <div className="mt-0.5 font-medium text-fg-primary">
                  {bundle.mom.salesSignals.budget}
                </div>
              )}
            </div>
            <div>
              <span className="text-[10px] uppercase tracking-wider text-fg-tertiary">
                Timeline
              </span>
              {editingMom ? (
                <Input
                  value={draftSignals.timeline}
                  onChange={(e) =>
                    setDraftSignals((s) => ({ ...s, timeline: e.target.value }))
                  }
                  className="mt-1 h-7 text-xs"
                />
              ) : (
                <div className="mt-0.5 font-medium text-fg-primary">
                  {bundle.mom.salesSignals.timeline}
                </div>
              )}
            </div>
            <div>
              <span className="text-[10px] uppercase tracking-wider text-fg-tertiary">
                Decision Maker
              </span>
              {editingMom ? (
                <Input
                  value={draftSignals.decisionMaker}
                  onChange={(e) =>
                    setDraftSignals((s) => ({
                      ...s,
                      decisionMaker: e.target.value,
                    }))
                  }
                  className="mt-1 h-7 text-xs"
                />
              ) : (
                <div className="mt-0.5 font-medium text-fg-primary">
                  {bundle.mom.salesSignals.decisionMaker}
                </div>
              )}
            </div>
            <div>
              <span className="text-[10px] uppercase tracking-wider text-fg-tertiary">
                Sentiment
              </span>
              <div className="mt-1">
                {editingMom ? (
                  <select
                    value={draftSignals.sentiment}
                    onChange={(e) =>
                      setDraftSignals((s) => ({
                        ...s,
                        sentiment: e.target.value as SalesSignals["sentiment"],
                      }))
                    }
                    className="surface-neu-inset h-7 w-full rounded-control border border-border-subtle px-2 text-xs text-fg-primary focus:border-accent focus:outline-none"
                  >
                    <option value="POSITIVE">POSITIVE</option>
                    <option value="NEUTRAL">NEUTRAL</option>
                    <option value="CAUTIOUS">CAUTIOUS</option>
                    <option value="NEGATIVE">NEGATIVE</option>
                  </select>
                ) : (
                  <Badge
                    variant={
                      SENTIMENT_VARIANT[bundle.mom.salesSignals.sentiment]
                    }
                  >
                    {bundle.mom.salesSignals.sentiment}
                  </Badge>
                )}
              </div>
            </div>
          </div>

          {editingMom ? (
            <div className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-medium text-fg-secondary">
                  Executive Summary
                </label>
                <textarea
                  rows={3}
                  value={draftSummary}
                  onChange={(e) => setDraftSummary(e.target.value)}
                  className="surface-neu-inset w-full rounded-control border border-border-subtle px-3 py-2 text-xs text-fg-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
                />
              </div>
              <div>
                <label className="mb-1 block font-medium text-fg-secondary">
                  Key Points (one per line)
                </label>
                <textarea
                  rows={3}
                  value={draftKeyPoints}
                  onChange={(e) => setDraftKeyPoints(e.target.value)}
                  className="surface-neu-inset w-full rounded-control border border-border-subtle px-3 py-2 text-xs text-fg-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
                />
              </div>
              <div>
                <label className="mb-1 block font-medium text-fg-secondary">
                  Decisions (one per line)
                </label>
                <textarea
                  rows={2}
                  value={draftDecisions}
                  onChange={(e) => setDraftDecisions(e.target.value)}
                  className="surface-neu-inset w-full rounded-control border border-border-subtle px-3 py-2 text-xs text-fg-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
                />
              </div>
              <div>
                <label className="mb-1 block font-medium text-fg-secondary">
                  Objections &amp; Risks (one per line)
                </label>
                <textarea
                  rows={2}
                  value={draftObjections}
                  onChange={(e) => setDraftObjections(e.target.value)}
                  className="surface-neu-inset w-full rounded-control border border-border-subtle px-3 py-2 text-xs text-fg-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
                />
              </div>
              <div>
                <label className="mb-1 block font-medium text-fg-secondary">
                  Next Steps (one per line)
                </label>
                <textarea
                  rows={2}
                  value={draftNextSteps}
                  onChange={(e) => setDraftNextSteps(e.target.value)}
                  className="surface-neu-inset w-full rounded-control border border-border-subtle px-3 py-2 text-xs text-fg-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
                />
              </div>
              <Button
                size="sm"
                variant="primary"
                disabled={busyAction !== null}
                onClick={handleSaveMom}
              >
                {busyAction === "save-mom" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Check className="h-3.5 w-3.5" />
                )}
                Save MoM changes
              </Button>
            </div>
          ) : (
            <div className="space-y-3 text-xs">
              <div>
                <div className="font-semibold text-fg-primary">Summary</div>
                <p className="mt-1 leading-relaxed text-fg-secondary">
                  {bundle.mom.summary}
                </p>
              </div>
              <div>
                <div className="font-semibold text-fg-primary">Key Points</div>
                <ul className="mt-1 list-disc space-y-1 pl-4 text-fg-secondary">
                  {bundle.mom.keyPoints.map((kp, i) => (
                    <li key={`kp-${i}`}>{kp}</li>
                  ))}
                </ul>
              </div>
              {bundle.mom.decisions.length > 0 && (
                <div>
                  <div className="font-semibold text-fg-primary">Decisions</div>
                  <ul className="mt-1 list-disc space-y-1 pl-4 text-fg-secondary">
                    {bundle.mom.decisions.map((d, i) => (
                      <li key={`dec-${i}`}>{d}</li>
                    ))}
                  </ul>
                </div>
              )}
              {bundle.mom.objections.length > 0 && (
                <div>
                  <div className="font-semibold text-fg-primary">
                    Objections &amp; Risks
                  </div>
                  <ul className="mt-1 list-disc space-y-1 pl-4 text-fg-secondary">
                    {bundle.mom.objections.map((o, i) => (
                      <li key={`obj-${i}`}>{o}</li>
                    ))}
                  </ul>
                </div>
              )}
              <div>
                <div className="font-semibold text-fg-primary">Next Steps</div>
                <ul className="mt-1 list-disc space-y-1 pl-4 text-fg-secondary">
                  {bundle.mom.nextSteps.map((s, i) => (
                    <li key={`ns-${i}`}>{s}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Action Items (Checkable & Synced to /follow-ups) */}
      <div className="space-y-2.5 rounded-control border border-border-subtle bg-surface p-4">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-[0.06em] text-fg-tertiary">
            Action Items ({bundle.actionItems.filter((a) => a.completed).length}/
            {bundle.actionItems.length})
          </span>
        </div>

        {bundle.actionItems.length === 0 ? (
          <p className="text-xs text-fg-tertiary">
            No action items yet. Generate AI MoM or add one below.
          </p>
        ) : (
          <div className="space-y-1.5">
            {bundle.actionItems.map((item) => (
              <div
                key={item.id}
                className="flex items-start justify-between gap-2 rounded-control border border-border-subtle bg-subtle/30 px-2.5 py-2"
              >
                <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-2">
                  <input
                    type="checkbox"
                    checked={item.completed}
                    disabled={!canMutate}
                    onChange={(e) =>
                      handleToggleActionItem(item.id, e.target.checked)
                    }
                    className="mt-0.5 h-3.5 w-3.5 rounded accent-accent"
                  />
                  <div className="min-w-0">
                    <div
                      className={cn(
                        "text-xs font-medium",
                        item.completed
                          ? "text-fg-tertiary line-through"
                          : "text-fg-primary",
                      )}
                    >
                      {item.title}
                    </div>
                    <div className="mt-0.5 text-[11px] text-fg-tertiary">
                      {item.ownerName}
                      {item.dueDate ? ` · Due ${item.dueDate}` : ""}
                    </div>
                  </div>
                </label>
                {canMutate && (
                  <button
                    type="button"
                    aria-label="Delete action item"
                    onClick={() => handleDeleteActionItem(item.id)}
                    className="rounded p-1 text-fg-tertiary hover:bg-subtle hover:text-danger"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        {canMutate && (
          <form
            onSubmit={handleAddActionItem}
            className="grid grid-cols-1 gap-2 border-t border-border-subtle pt-2.5 sm:grid-cols-12"
          >
            <Input
              placeholder="Add action item..."
              value={newItemTitle}
              onChange={(e) => setNewItemTitle(e.target.value)}
              className="h-8 text-xs sm:col-span-6"
            />
            <Input
              placeholder="Owner"
              value={newItemOwner}
              onChange={(e) => setNewItemOwner(e.target.value)}
              className="h-8 text-xs sm:col-span-3"
            />
            <div className="flex gap-1.5 sm:col-span-3">
              <Input
                type="date"
                value={newItemDue}
                onChange={(e) => setNewItemDue(e.target.value)}
                className="h-8 min-w-0 flex-1 text-xs"
              />
              <Button
                type="submit"
                size="icon-sm"
                variant="secondary"
                disabled={busyAction !== null || !newItemTitle.trim()}
                aria-label="Add action item"
              >
                <Plus className="h-3.5 w-3.5" />
              </Button>
            </div>
          </form>
        )}
      </div>

      {/* Recording Player + Searchable Timestamp-Synced Transcript */}
      {bundle.transcript && (
        <div className="space-y-3 rounded-control border border-border-subtle bg-surface p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Film className="h-3.5 w-3.5 text-fg-tertiary" />
              <span className="text-xs font-semibold uppercase tracking-[0.06em] text-fg-tertiary">
                Diarized Transcript
              </span>
              <Badge variant="neutral" className="text-[10px]">
                {bundle.transcript.language}
              </Badge>
              {bundle.transcript.provider === "mock" && (
                <Badge variant="warning" className="text-[10px]">
                  Simulated preview
                </Badge>
              )}
            </div>
            <span className="font-mono text-[11px] text-fg-tertiary">
              {formatSecondsToTimestamp(playbackSec)} /{" "}
              {formatSecondsToTimestamp(maxDurationSec)}
            </span>
          </div>

          {bundle.transcript.provider === "mock" && (
            <div className="rounded-control border border-warning-border bg-warning-soft/60 px-3 py-2 text-[11px] text-warning">
              No recorded audio file was available (S3 cloud recording storage is pending setup), so this transcript is a simulated preview rather than live audio transcription.
            </div>
          )}

          {isPlayableMedia && bundle.recording ? (
            <video
              ref={mediaRef}
              controls
              src={bundle.recording.downloadUrl}
              onTimeUpdate={(e) =>
                setPlaybackSec(Math.floor(e.currentTarget.currentTime))
              }
              className="max-h-44 w-full rounded-control border border-border-subtle bg-canvas"
            />
          ) : (
            <div className="rounded-control border border-border-subtle bg-subtle/40 px-3 py-2">
              <div className="flex items-center justify-between text-[11px] text-fg-secondary">
                <span>Synced Playback Timeline</span>
                <span className="font-mono text-fg-primary">
                  {formatSecondsToTimestamp(playbackSec)}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={maxDurationSec}
                value={playbackSec}
                onChange={(e) => setPlaybackSec(Number(e.target.value))}
                aria-label="Transcript playback timeline"
                className="mt-1.5 w-full accent-accent"
              />
            </div>
          )}

          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-fg-tertiary" />
            <Input
              placeholder="Search transcript by keyword or speaker..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-8 pl-8 text-xs"
            />
          </div>

          <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
            {filteredSegments.length === 0 ? (
              <p className="py-3 text-center text-xs text-fg-tertiary">
                No transcript lines match &ldquo;{searchQuery}&rdquo;.
              </p>
            ) : (
              filteredSegments.map((seg) => {
                const isActive =
                  playbackSec >= seg.startSec && playbackSec <= seg.endSec;
                return (
                  <div
                    key={seg.id}
                    className={cn(
                      "rounded-control border p-2.5 text-xs transition-colors",
                      isActive
                        ? "border-accent/60 bg-accent-soft/40"
                        : "border-border-subtle bg-subtle/25",
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-fg-primary">
                        {seg.speakerName}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleSeek(seg.startSec)}
                        className="rounded-pill bg-surface px-2 py-0.5 font-mono text-[10px] font-medium text-accent hover:bg-accent-soft"
                      >
                        {formatSecondsToTimestamp(seg.startSec)}
                      </button>
                    </div>
                    <p className="mt-1 leading-relaxed text-fg-secondary">
                      {seg.text}
                    </p>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Usage & Cost Footer */}
      {bundle.usage.totalAudioSec > 0 || bundle.usage.totalTokens > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-border-subtle bg-subtle/30 px-3 py-2 text-[11px] text-fg-tertiary">
          <span>
            AI Usage: {bundle.usage.totalAudioSec}s audio ·{" "}
            {bundle.usage.totalTokens.toLocaleString()} tokens
          </span>
          <span className="font-mono font-medium text-fg-secondary">
            Est. ${bundle.usage.totalCostUsd.toFixed(4)}
          </span>
        </div>
      ) : null}
    </div>
  );
}
