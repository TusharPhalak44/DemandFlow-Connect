"use client";

import * as React from "react";
import { Check, Loader2, ShieldCheck, Sparkles } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

export interface OrgPrivacyUsageData {
  dataRetentionDays: number;
  piiRedactionEnabled: boolean;
  deepgramConfigured: boolean;
  geminiConfigured: boolean;
  activeMomProvider: string;
  usageSummary: {
    totalCalls: number;
    totalCostUsd: number;
    totalAudioSeconds: number;
    totalTokens: number;
    byProvider: Record<
      string,
      { calls: number; costUsd: number; audioSeconds: number; tokens: number }
    >;
  };
}

export function PrivacyUsageCard({
  initialData,
}: {
  initialData: OrgPrivacyUsageData;
}) {
  const { toast } = useToast();
  const [retentionDays, setRetentionDays] = React.useState(
    initialData.dataRetentionDays,
  );
  const [piiRedaction, setPiiRedaction] = React.useState(
    initialData.piiRedactionEnabled,
  );
  const [saving, setSaving] = React.useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/settings/privacy", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dataRetentionDays: retentionDays,
          piiRedactionEnabled: piiRedaction,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast({
          tone: "danger",
          title: "Could not save privacy settings",
          description: data.error,
        });
        return;
      }
      toast({
        tone: "success",
        title: "AI privacy & retention updated",
        description: `Retention: ${retentionDays} days · PII Redaction: ${piiRedaction ? "Enabled" : "Disabled"}`,
      });
    } finally {
      setSaving(false);
    }
  };

  const providers = Object.entries(initialData.usageSummary.byProvider);

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="h-4 w-4 text-accent" strokeWidth={1.6} />
              AI Privacy, Data Retention &amp; Cost Telemetry
            </CardTitle>
            <CardDescription className="mt-1">
              Control consent-gated Deepgram transcription, Gemini MoM PII
              redaction, retention windows, and metered AI spend.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant={initialData.deepgramConfigured ? "success" : "neutral"}>
              Deepgram: {initialData.deepgramConfigured ? "Live" : "Dev Mock"}
            </Badge>
            <Badge variant={initialData.geminiConfigured ? "success" : "neutral"}>
              Gemini ({initialData.activeMomProvider}):{" "}
              {initialData.geminiConfigured ? "Live" : "Dev Mock"}
            </Badge>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="surface-neu-inset rounded-control border border-border-subtle/70 p-3.5">
            <label
              htmlFor="retention-select"
              className="block text-xs font-semibold text-fg-primary"
            >
              Recording &amp; Transcript Retention Window
            </label>
            <p className="mt-0.5 text-[11px] text-fg-secondary">
              Applies organization-wide to stored recordings, transcripts, and
              AI summaries.
            </p>
            <select
              id="retention-select"
              value={retentionDays}
              onChange={(e) => setRetentionDays(Number(e.target.value))}
              className="surface-neu-button mt-2.5 h-9 w-full rounded-control border border-border-subtle px-3 text-xs text-fg-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
            >
              <option value={30}>30 days (Strict)</option>
              <option value={90}>90 days (Standard)</option>
              <option value={180}>180 days (Extended)</option>
              <option value={365}>365 days (Annual compliance)</option>
            </select>
          </div>

          <div className="surface-neu-inset flex flex-col justify-between rounded-control border border-border-subtle/70 p-3.5">
            <div>
              <div className="text-xs font-semibold text-fg-primary">
                Automatic PII Redaction
              </div>
              <p className="mt-0.5 text-[11px] text-fg-secondary">
                Redacts emails, phone numbers, card numbers, and IDs before
                transcripts are stored or sent to Gemini.
              </p>
            </div>
            <label className="mt-3 flex cursor-pointer items-center gap-2.5 text-xs font-medium text-fg-primary">
              <input
                type="checkbox"
                checked={piiRedaction}
                onChange={(e) => setPiiRedaction(e.target.checked)}
                className="h-4 w-4 rounded accent-accent"
              />
              Enable PII redaction across all meetings
            </label>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3">
          <p className="text-[11px] text-fg-tertiary">
            Hard privacy invariant: zero recordings or transcripts are processed
            unless per-meeting consent is granted.
          </p>
          <Button
            size="sm"
            variant="primary"
            disabled={saving}
            onClick={handleSave}
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Check className="h-3.5 w-3.5" />
            )}
            Save privacy policy
          </Button>
        </div>

        <div className="rounded-control border border-border-subtle bg-surface p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-fg-primary">
              <Sparkles className="h-3.5 w-3.5 text-accent" />
              Organization AI Usage &amp; Cost
            </span>
            <span className="text-xs font-semibold text-fg-primary tabular-nums">
              Total Est. ${initialData.usageSummary.totalCostUsd.toFixed(4)}
            </span>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            <div className="surface-neu-inset rounded-control p-2.5">
              <div className="text-sm font-semibold text-fg-primary tabular-nums">
                {initialData.usageSummary.totalCalls}
              </div>
              <div className="text-[11px] text-fg-secondary">AI Operations</div>
            </div>
            <div className="surface-neu-inset rounded-control p-2.5">
              <div className="text-sm font-semibold text-fg-primary tabular-nums">
                {Math.round(initialData.usageSummary.totalAudioSeconds / 60)}m
              </div>
              <div className="text-[11px] text-fg-secondary">Audio Processed</div>
            </div>
            <div className="surface-neu-inset rounded-control p-2.5">
              <div className="text-sm font-semibold text-fg-primary tabular-nums">
                {initialData.usageSummary.totalTokens.toLocaleString()}
              </div>
              <div className="text-[11px] text-fg-secondary">LLM Tokens</div>
            </div>
          </div>

          {providers.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2 border-t border-border-subtle pt-2.5 text-[11px] text-fg-secondary">
              {providers.map(([prov, stats]) => (
                <Badge key={prov} variant="neutral" className="tabular-nums">
                  {prov}: {stats.calls} calls · ${stats.costUsd.toFixed(4)}
                </Badge>
              ))}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
