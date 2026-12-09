"use client";

import * as React from "react";
import { BellRing, Check, Loader2, Send } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

export interface NotificationSettingsDTO {
  slackWebhookUrl: string;
  digestEmailEnabled: boolean;
  envSlackConfigured: boolean;
}

export function NotificationSettingsCard({
  initialData,
}: {
  initialData: NotificationSettingsDTO;
}) {
  const { toast } = useToast();
  const [slackUrl, setSlackUrl] = React.useState(initialData.slackWebhookUrl);
  const [emailDigest, setEmailDigest] = React.useState(
    initialData.digestEmailEnabled,
  );
  const [saving, setSaving] = React.useState(false);
  const [sendingTest, setSendingTest] = React.useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/settings/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slackWebhookUrl: slackUrl.trim() || null,
          digestEmailEnabled: emailDigest,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast({
          tone: "danger",
          title: "Could not save notification settings",
          description: data.error,
        });
        return;
      }
      toast({
        tone: "success",
        title: "Notification & digest preferences saved",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleTestDigest = async () => {
    setSendingTest(true);
    try {
      const res = await fetch("/api/settings/notifications", { method: "POST" });
      const data = (await res.json()) as {
        results?: Array<{
          newBookings: number;
          noShows: number;
          overdueActionItems: number;
          emailsSent: number;
          emailMode?: "resend" | "pending_setup" | "disabled";
          slackStatus: string;
        }>;
        error?: string;
      };
      if (!res.ok) {
        toast({
          tone: "danger",
          title: "Test digest failed",
          description: data.error,
        });
        return;
      }
      const first = data.results?.[0];
      const emailSummary =
        first?.emailMode === "pending_setup"
          ? "email paused (Resend pending setup)"
          : `${first?.emailsSent ?? 0} email`;
      toast({
        tone: first?.emailMode === "pending_setup" ? "warning" : "success",
        title: "Digest run completed",
        description: first
          ? `${first.newBookings} booked · ${first.noShows} no-shows · ${first.overdueActionItems} overdue (${emailSummary}, Slack: ${first.slackStatus}).`
          : "Daily digest executed.",
      });
    } finally {
      setSendingTest(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <BellRing className="h-4 w-4 text-accent" strokeWidth={1.6} />
              Notifications &amp; Daily Digest (Slack / Email)
            </CardTitle>
            <CardDescription className="mt-1">
              Deliver automated daily summaries for new bookings, no-shows, and
              overdue meeting action items.
            </CardDescription>
          </div>
          <Badge variant={slackUrl || initialData.envSlackConfigured ? "success" : "neutral"}>
            Slack: {slackUrl || initialData.envSlackConfigured ? "Configured" : "Optional"}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-control border border-border-subtle bg-subtle/30 p-3.5">
            <label
              htmlFor="slack-webhook-input"
              className="block text-xs font-semibold text-fg-primary"
            >
              Slack Incoming Webhook URL (optional)
            </label>
            <p className="mt-0.5 text-[11px] text-fg-secondary">
              Posts daily booking &amp; overdue follow-up summaries to your
              revenue operations channel.
            </p>
            <Input
              id="slack-webhook-input"
              type="url"
              placeholder="https://hooks.slack.com/services/..."
              value={slackUrl}
              onChange={(e) => setSlackUrl(e.target.value)}
              className="mt-2.5 h-9 text-xs"
            />
          </div>

          <div className="flex flex-col justify-between rounded-control border border-border-subtle bg-subtle/30 p-3.5">
            <div>
              <div className="text-xs font-semibold text-fg-primary">
                Daily Email Digest to Workspace Admins
              </div>
              <p className="mt-0.5 text-[11px] text-fg-secondary">
                Powered by Vercel Cron (<code>/api/cron/digest</code>) and
                Resend (or dev console fallback).
              </p>
            </div>
            <label className="mt-3 flex cursor-pointer items-center gap-2.5 text-xs font-medium text-fg-primary">
              <input
                type="checkbox"
                checked={emailDigest}
                onChange={(e) => setEmailDigest(e.target.checked)}
                className="h-4 w-4 rounded accent-accent"
              />
              Enable automated daily email digest
            </label>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2">
          <Button
            size="sm"
            variant="secondary"
            disabled={sendingTest}
            onClick={handleTestDigest}
          >
            {sendingTest ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
            Send test digest now
          </Button>
          <Button size="sm" variant="primary" disabled={saving} onClick={handleSave}>
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Check className="h-3.5 w-3.5" />
            )}
            Save digest settings
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
