"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Calendar, RefreshCw, Unplug } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge, StatusPill } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import type { CampaignColorId } from "@/lib/tokens";
import {
  disconnectGoogleCalendarAction,
  syncOwnGoogleCalendarAction,
} from "@/features/calendar/server/actions";

export interface CalendarConnectionItem {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  userRole: string;
  avatarColor: number;
  accountEmail: string | null;
  status: "CONNECTED" | "REVOKED" | "ERROR";
  lastSyncedAt: string | null;
  lastError: string | null;
  busyBlocksCount: number;
}

export function CalendarIntegrationsCard({
  currentUserId,
  oauthConfigured,
  connections,
  calendarNotice,
}: {
  currentUserId: string;
  oauthConfigured: boolean;
  connections: CalendarConnectionItem[];
  calendarNotice?: { tone: "success" | "danger"; message: string } | null;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [syncing, setSyncing] = React.useState(false);
  const [disconnecting, setDisconnecting] = React.useState(false);

  const mine = connections.find((c) => c.userId === currentUserId) ?? null;

  return (
    <Card>
      <CardHeader className="flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle>Google Calendar Sync</CardTitle>
            <Badge variant="code">AES-256-GCM · 10m cache</Badge>
          </div>
          <CardDescription>
            Each rep connects their own Google Calendar (narrow scopes: freebusy read + event write)
          </CardDescription>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {mine && mine.status === "CONNECTED" && (
            <>
              <Button
                size="sm"
                variant="secondary"
                loading={syncing}
                loadingText="Syncing…"
                className="gap-1.5"
                onClick={async () => {
                  setSyncing(true);
                  const res = await syncOwnGoogleCalendarAction();
                  setSyncing(false);
                  if (!res.ok) {
                    toast({ tone: "danger", title: "Sync failed", description: res.error });
                  } else {
                    toast({
                      tone: "success",
                      title: "Google Calendar refreshed",
                      description: `Cached ${res.count} busy block${res.count === 1 ? "" : "s"} for the next 21 days.`,
                    });
                    router.refresh();
                  }
                }}
              >
                <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.5} />
                Refresh free/busy
              </Button>
              <Button
                size="sm"
                variant="ghost"
                loading={disconnecting}
                className="gap-1.5 text-fg-tertiary hover:text-danger"
                onClick={async () => {
                  setDisconnecting(true);
                  const res = await disconnectGoogleCalendarAction();
                  setDisconnecting(false);
                  if (res.ok) {
                    toast({ tone: "warning", title: "Google Calendar disconnected" });
                    router.refresh();
                  } else {
                    toast({
                      tone: "danger",
                      title: "Disconnect failed",
                      description: res.error ?? "Could not disconnect Google Calendar.",
                    });
                  }
                }}
              >
                <Unplug className="h-3.5 w-3.5" strokeWidth={1.5} />
                Disconnect
              </Button>
            </>
          )}

          {(!mine || mine.status !== "CONNECTED") &&
            (oauthConfigured ? (
              <Button
                asChild
                size="sm"
                variant={mine?.status === "REVOKED" ? "destructive" : "primary"}
                className="gap-1.5"
              >
                <a href="/api/integrations/google/connect">
                  <Calendar className="h-3.5 w-3.5" strokeWidth={1.75} />
                  {mine?.status === "REVOKED"
                    ? "Reconnect Google Calendar"
                    : "Connect Google Calendar"}
                </a>
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled
                className="gap-1.5"
              >
                <Calendar className="h-3.5 w-3.5" strokeWidth={1.75} />
                Google Calendar (Pending setup)
              </Button>
            ))}
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        {calendarNotice && (
          <div
            role="status"
            className={
              calendarNotice.tone === "success"
                ? "rounded-control border border-success-border bg-success-soft p-3 text-xs text-success"
                : "rounded-control border border-danger-border bg-danger-soft p-3 text-xs text-danger"
            }
          >
            {calendarNotice.message}
          </div>
        )}

        {!oauthConfigured && (
          <div className="rounded-control border border-warning-border bg-warning-soft/60 p-3 text-xs text-warning">
            Google Calendar OAuth credentials are pending setup. Scheduling continues using working hours and DemandFlow bookings until Google Calendar API and OAuth keys are enabled.
          </div>
        )}

        {mine?.status === "REVOKED" && (
          <div className="flex items-start gap-2.5 rounded-control border border-danger-border bg-danger-soft p-3 text-xs text-danger">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
            <div>
              <div className="font-semibold">Google Calendar token revoked or expired</div>
              <p className="mt-0.5 opacity-90">
                {mine.lastError || "Your calendar is paused from slot calculation until reconnected."}
              </p>
            </div>
          </div>
        )}

        {connections.length === 0 ? (
          <div className="rounded-control border border-dashed border-border-default bg-muted/35 px-4 py-5 text-center text-xs text-fg-secondary">
            No reps have connected Google Calendar yet. Click{" "}
            <strong className="text-fg-primary">Connect Google Calendar</strong> above to link your
            Google account and start caching live free/busy availability.
          </div>
        ) : (
          <div className="divide-y divide-border-subtle">
            {connections.map((conn) => (
              <div
                key={conn.id}
                className="flex flex-wrap items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
              >
                <div className="flex items-center gap-2.5">
                  <Avatar
                    name={conn.userName}
                    colorId={(((conn.avatarColor - 1) % 12) + 1) as CampaignColorId}
                    size="xs"
                    online={conn.status === "CONNECTED"}
                  />
                  <div>
                    <div className="text-xs font-medium text-fg-primary">{conn.userName}</div>
                    <div className="font-mono text-[11px] text-fg-tertiary">
                      {conn.accountEmail ?? conn.userEmail} · {conn.busyBlocksCount} cached busy blocks
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {conn.lastSyncedAt && (
                    <span className="font-mono text-[10px] text-fg-tertiary tabular-nums">
                      Synced {conn.lastSyncedAt.slice(11, 16)} UTC
                    </span>
                  )}
                  <StatusPill
                    status={
                      conn.status === "CONNECTED"
                        ? "confirmed"
                        : conn.status === "REVOKED"
                          ? "overdue"
                          : "pending"
                    }
                    label={
                      conn.status === "CONNECTED"
                        ? "Connected"
                        : conn.status === "REVOKED"
                          ? "Revoked"
                          : "Sync Error"
                    }
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
