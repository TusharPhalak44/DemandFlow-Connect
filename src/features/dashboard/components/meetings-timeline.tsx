"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowUpRight, Clock, Users, Video } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge, CampaignBadge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { StaggerItem, StaggerList } from "@/components/motion/primitives";
import { TODAY_MEETINGS, getMemberById, type DemoMeeting } from "@/lib/demo-data";
import { cn } from "@/lib/utils";

function formatCountdown(totalSeconds: number): string {
  if (totalSeconds <= 0) return "Starting now";
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  if (hrs > 0) return `starts in ${hrs}h ${mins}m`;
  if (mins >= 15) return `starts in ${mins} min`;
  return `starts in ${mins}m ${String(secs).padStart(2, "0")}s`;
}

export function MeetingsTimeline({ meetings = TODAY_MEETINGS }: { meetings?: DemoMeeting[] }) {
  const [elapsedSec, setElapsedSec] = React.useState(0);

  React.useEffect(() => {
    const timer = window.setInterval(() => {
      setElapsedSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="pb-3">
        <div>
          <div className="flex items-center gap-2">
            <CardTitle>Today&apos;s meetings</CardTitle>
            <Badge variant="code">{meetings.length}</Badge>
          </div>
          <CardDescription>Live room status &amp; synced rep schedules (IST · UTC+5:30)</CardDescription>
        </div>
        <Button asChild variant="ghost" size="sm" className="h-8 gap-1 text-xs">
          <Link href="/calendar">
            Master calendar
            <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} />
          </Link>
        </Button>
      </CardHeader>

      <CardContent className="flex-1 pt-1">
        <StaggerList className="space-y-2.5">
          {meetings.map((meeting) => {
            const host = getMemberById(meeting.hostId);
            const isLive = meeting.status === "live";
            const remainingSec = Math.max(0, meeting.startsInMin * 60 - elapsedSec);

            return (
              <StaggerItem
                key={meeting.id}
                data-campaign={meeting.colorId}
                className={cn(
                  "camp-border-l group relative flex flex-col gap-3 rounded-control border border-border-subtle bg-muted/40 p-3.5 transition-all duration-150 hover:border-border-default hover:bg-subtle/50 sm:flex-row sm:items-center sm:justify-between",
                  isLive && "border-live-border bg-live-soft/35",
                )}
              >
                <div className="flex min-w-0 items-start gap-3.5">
                  {/* Time column */}
                  <div className="w-14 shrink-0 pt-0.5">
                    <div className="font-mono text-sm font-semibold text-fg-primary tabular-nums">
                      {meeting.startTimeLabel}
                    </div>
                    <div className="font-mono text-[11px] text-fg-tertiary tabular-nums">
                      {meeting.durationMin}m
                    </div>
                  </div>

                  {/* Meeting details */}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium text-fg-primary">
                        {meeting.title}
                      </span>
                      <CampaignBadge code={meeting.campaignCode} colorId={meeting.colorId} />
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-fg-secondary">
                      <span className="truncate">
                        {meeting.prospectName} · {meeting.prospectCompany}
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-fg-tertiary">
                        <Avatar name={host.name} colorId={host.avatarColor} size="xs" />
                        <span>{host.name}</span>
                      </span>
                      {isLive && meeting.waitingCount && meeting.waitingCount > 0 && (
                        <Badge variant="accent" className="gap-1 py-0 text-[11px]">
                          <Users className="h-3 w-3" strokeWidth={1.5} />
                          {meeting.waitingCount} in lobby
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>

                {/* Live status / countdown + CTA */}
                <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 sm:justify-end">
                  {isLive ? (
                    <>
                      <span
                        className="inline-flex items-center gap-2 rounded-pill border border-live-border bg-live-soft px-2.5 py-0.5 text-xs font-medium whitespace-nowrap text-live"
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <span className="relative flex h-2 w-2 items-center justify-center">
                            <span className="animate-live-ring absolute inset-0 rounded-full bg-live opacity-75" />
                            <span className="relative h-2 w-2 rounded-full bg-live" />
                          </span>
                          <span>Live</span>
                        </span>
                        {meeting.recording && (
                          <>
                            <span aria-hidden="true" className="h-3 w-px bg-live-border" />
                            <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-danger">
                              <span className="h-1.5 w-1.5 rounded-full bg-danger" />
                              REC
                            </span>
                          </>
                        )}
                      </span>
                      <Button asChild size="sm" variant="live" className="h-8 gap-1.5">
                        <Link href="/meetings">
                          <Video className="h-3.5 w-3.5" strokeWidth={1.75} />
                          Join
                        </Link>
                      </Button>
                    </>
                  ) : (
                    <>
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-pill border px-2.5 py-0.5 font-mono text-[11px] font-medium tabular-nums",
                          meeting.status === "starting_soon"
                            ? "border-accent-border bg-accent-soft text-accent"
                            : "border-border-subtle bg-surface text-fg-secondary",
                        )}
                      >
                        <Clock className="h-3 w-3" strokeWidth={1.5} />
                        {formatCountdown(remainingSec)}
                      </span>
                      <Button
                        asChild
                        size="sm"
                        variant="secondary"
                        className="h-8 text-xs opacity-90 group-hover:opacity-100"
                      >
                        <Link href="/meetings">Prep</Link>
                      </Button>
                    </>
                  )}
                </div>
              </StaggerItem>
            );
          })}
        </StaggerList>
      </CardContent>
    </Card>
  );
}
