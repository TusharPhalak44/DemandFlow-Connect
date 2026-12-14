"use client";

import * as React from "react";
import Link from "next/link";
import {
  Activity,
  ArrowUpRight,
  CalendarCheck2,
  CalendarClock,
  CheckSquare,
  Clock,
  FileText,
  Globe,
  Layers,
  Sparkles,
  Video,
} from "lucide-react";
import { PageTransition, StaggerList } from "@/components/motion/primitives";
import { KpiCard } from "@/components/ui/kpi-card";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge, CampaignBadge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { EmptyState } from "@/components/ui/empty-state";
import type { CampaignColorId } from "@/lib/tokens";
import { cn } from "@/lib/utils";

export interface DashboardMeetingRow {
  id: string;
  title: string;
  campaignCode: string | null;
  colorId: CampaignColorId;
  prospectName: string;
  prospectCompany: string | null;
  hostName: string;
  hostAvatarColor: CampaignColorId;
  startTimeLabel: string;
  dateLabel: string;
  durationMin: number;
  status: string;
}

export interface DashboardPendingMom {
  id: string;
  bookingId: string;
  meetingTitle: string;
  campaignCode: string | null;
  colorId: CampaignColorId;
  prospectCompany: string;
  summary: string;
  createdLabel: string;
  decisionsCount: number;
  actionItemsCount: number;
}

export interface DashboardOverdueItem {
  id: string;
  bookingId: string;
  title: string;
  ownerName: string;
  prospectName: string;
  prospectCompany: string | null;
  dueLabel: string;
}

export interface DashboardDayBucket {
  day: string;
  dateLabel: string;
  count: number;
}

export interface DashboardData {
  firstName: string;
  orgName: string;
  todayLabel: string;
  timezone: string;
  liveCampaignCount: number;
  clientCount: number;
  liveCallsCount: number;
  bookingsThisWeek: number;
  showRatePct: number | null;
  avgLeadTimeDays: number | null;
  pendingMomsCount: number;
  publicPageHref: string;
  publicPageLabel: string;
  agentDeskHref: string;
  upcomingMeetings: DashboardMeetingRow[];
  pendingMoms: DashboardPendingMom[];
  overdueFollowUps: DashboardOverdueItem[];
  weeklyBuckets: DashboardDayBucket[];
}

export function DashboardClient({ data }: { data: DashboardData }) {
  const maxDayCount = Math.max(
    4,
    ...data.weeklyBuckets.map((d) => d.count),
  );
  const weeklyTotal = data.weeklyBuckets.reduce((acc, d) => acc + d.count, 0);
  const showRateText =
    data.showRatePct !== null ? `${data.showRatePct.toFixed(1)}%` : "—";
  const avgLeadText =
    data.avgLeadTimeDays !== null ? `${data.avgLeadTimeDays.toFixed(1)}d` : "—";

  return (
    <PageTransition className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 pb-12 lg:px-8">
      {/* Page Header */}
      <div className="flex flex-col gap-4 border-b border-border-subtle pb-6 xl:flex-row xl:items-end xl:justify-between">
        <div className="min-w-0 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-fg-secondary">
            <span className="uppercase tracking-[0.06em]">Command Desk</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{data.todayLabel}</span>
            <span aria-hidden="true">·</span>
            <span>
              {data.liveCampaignCount}{" "}
              {data.liveCampaignCount === 1
                ? "live client campaign"
                : "live client campaigns"}
            </span>
          </div>
          <h1 className="mt-1.5 text-[26px] leading-[1.25] font-semibold tracking-[-0.025em] text-fg-primary">
            Welcome back, {data.firstName}
          </h1>
          <p className="mt-1 text-sm text-fg-secondary">
            {data.liveCallsCount > 0
              ? `${data.liveCallsCount} live ${data.liveCallsCount === 1 ? "call" : "calls"} in progress, `
              : "No live calls right now, "}
            {data.pendingMomsCount} {data.pendingMomsCount === 1 ? "MoM awaits" : "MoMs await"}{" "}
            host sign-off, and{" "}
            <span className="font-semibold text-fg-primary tabular-nums">
              {data.bookingsThisWeek}
            </span>{" "}
            {data.bookingsThisWeek === 1 ? "meeting is" : "meetings are"} scheduled this week.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-3">
          <Button asChild variant="secondary" size="md" className="gap-1.5">
            <Link href={data.publicPageHref}>
              <Globe className="h-4 w-4" strokeWidth={1.5} />
              {data.publicPageLabel}
            </Link>
          </Button>

          <Button asChild size="md" className="gap-1.5">
            <Link href={data.agentDeskHref}>
              <CalendarClock className="h-4 w-4" strokeWidth={1.75} />
              Open meetings
            </Link>
          </Button>
        </div>
      </div>

      {/* Main Bento Container */}
      <div className="space-y-6">
        {/* Row 1: Live KPI Strip */}
        <StaggerList className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard
            label="Show Rate (30d)"
            value={showRateText}
            delta={data.showRatePct !== null ? "Live DB" : "No outcomes yet"}
            deltaTone={data.showRatePct !== null && data.showRatePct >= 75 ? "positive" : "neutral"}
            footnote="completed vs no-show"
            accentTone="success"
            icon={<Activity className="h-4 w-4" strokeWidth={1.5} />}
          />
          <KpiCard
            label="Bookings This Week"
            value={String(data.bookingsThisWeek)}
            delta={`${data.upcomingMeetings.length} upcoming`}
            deltaTone={data.bookingsThisWeek > 0 ? "positive" : "neutral"}
            footnote="last 7 days"
            accentTone="accent"
            sparkline={weeklyTotal > 0 ? data.weeklyBuckets.map((b) => b.count) : undefined}
            icon={<CalendarCheck2 className="h-4 w-4" strokeWidth={1.5} />}
          />
          <KpiCard
            label="Live Campaigns"
            value={String(data.liveCampaignCount)}
            delta={`${data.clientCount} ${data.clientCount === 1 ? "client" : "clients"}`}
            deltaTone="neutral"
            footnote={data.orgName}
            accentTone="live"
            icon={<Layers className="h-4 w-4" strokeWidth={1.5} />}
          />
          <KpiCard
            label="Avg Lead Time"
            value={avgLeadText}
            delta={data.avgLeadTimeDays !== null ? "book to start" : "No bookings yet"}
            deltaTone="neutral"
            footnote="last 30 days"
            accentTone="warning"
            icon={<Clock className="h-4 w-4" strokeWidth={1.5} />}
          />
        </StaggerList>

        {/* Row 2: Upcoming Meetings + 7-Day Booking Volume */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Card className="flex h-full flex-col lg:col-span-7">
            <CardHeader className="pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <CardTitle>Upcoming meetings</CardTitle>
                  <Badge variant="code">{data.upcomingMeetings.length}</Badge>
                </div>
                <CardDescription>
                  Live room status &amp; scheduled meetings ({data.timezone})
                </CardDescription>
              </div>
              <Button asChild variant="ghost" size="sm" className="h-8 gap-1 text-xs">
                <Link href="/calendar">
                  Master calendar
                  <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                </Link>
              </Button>
            </CardHeader>

            <CardContent className="flex-1 pt-1">
              {data.upcomingMeetings.length === 0 ? (
                <EmptyState
                  variant="calendar"
                  title="No upcoming meetings yet"
                  description="Share your public booking link or create a client campaign to start scheduling meetings."
                  action={
                    <Button asChild size="sm">
                      <Link href="/settings/meeting-types">Configure meeting types</Link>
                    </Button>
                  }
                  secondaryAction={
                    <Button asChild size="sm" variant="secondary">
                      <Link href="/campaigns">Create campaign</Link>
                    </Button>
                  }
                />
              ) : (
                <div className="space-y-2.5">
                  {data.upcomingMeetings.map((meeting) => {
                    const isLive = meeting.status === "IN_PROGRESS";
                    return (
                      <div
                        key={meeting.id}
                        data-campaign={meeting.colorId}
                        className={cn(
                          "camp-border-l group relative flex flex-col gap-3 rounded-control border border-border-subtle bg-muted/40 p-3.5 transition-all duration-150 hover:border-border-default hover:bg-subtle/50 sm:flex-row sm:items-center sm:justify-between",
                          isLive && "border-live-border bg-live-soft/35",
                        )}
                      >
                        <div className="flex min-w-0 items-start gap-3.5">
                          <div className="w-20 shrink-0 pt-0.5">
                            <div className="font-mono text-sm font-semibold text-fg-primary tabular-nums">
                              {meeting.startTimeLabel}
                            </div>
                            <div className="font-mono text-[11px] text-fg-tertiary tabular-nums">
                              {meeting.dateLabel} · {meeting.durationMin}m
                            </div>
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="truncate text-sm font-medium text-fg-primary">
                                {meeting.title}
                              </span>
                              {meeting.campaignCode && (
                                <CampaignBadge
                                  code={meeting.campaignCode}
                                  colorId={meeting.colorId}
                                />
                              )}
                            </div>
                            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-fg-secondary">
                              <span className="truncate">
                                {meeting.prospectName}
                                {meeting.prospectCompany ? ` · ${meeting.prospectCompany}` : ""}
                              </span>
                              <span className="inline-flex items-center gap-1.5 text-fg-tertiary">
                                <Avatar
                                  name={meeting.hostName}
                                  colorId={meeting.hostAvatarColor}
                                  size="xs"
                                />
                                <span>{meeting.hostName}</span>
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          {isLive && (
                            <Badge variant="live" className="gap-1">
                              Live
                            </Badge>
                          )}
                          <Button
                            asChild
                            size="sm"
                            variant={isLive ? "live" : "secondary"}
                            className="h-8 gap-1.5 text-xs"
                          >
                            <Link href={`/room/${meeting.id}`}>
                              <Video className="h-3.5 w-3.5" strokeWidth={1.75} />
                              {isLive ? "Join" : "Open room"}
                            </Link>
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="flex h-full flex-col lg:col-span-5">
            <CardHeader className="pb-2">
              <div>
                <div className="flex items-center gap-2">
                  <CardTitle>7-day booking volume</CardTitle>
                  <Badge variant="code">{weeklyTotal} this wk</Badge>
                </div>
                <CardDescription>Confirmed appointments created across your workspace</CardDescription>
              </div>
              <Button asChild variant="ghost" size="sm" className="h-8 gap-1 text-xs">
                <Link href="/reports">
                  Analytics
                  <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                </Link>
              </Button>
            </CardHeader>

            <CardContent className="flex flex-1 flex-col justify-end pt-4">
              {weeklyTotal === 0 ? (
                <div className="flex flex-col items-center justify-center py-6 text-center">
                  <div className="flex h-24 w-full items-end justify-between gap-3 border-b border-border-subtle pb-2">
                    {data.weeklyBuckets.map((bucket) => (
                      <div
                        key={bucket.dateLabel}
                        className="flex flex-1 flex-col items-center justify-end gap-2"
                      >
                        <div className="h-[2px] w-full max-w-[36px] rounded-full bg-fg-muted/40" />
                        <span className="text-xs font-medium text-fg-secondary">
                          {bucket.day}
                        </span>
                      </div>
                    ))}
                  </div>
                  <p className="mt-4 text-xs text-fg-secondary">
                    No bookings recorded in the last 7 days.
                  </p>
                </div>
              ) : (
                <div className="flex h-48 items-end justify-between gap-3 border-b border-border-subtle pt-4 pb-2">
                  {data.weeklyBuckets.map((bucket) => {
                    const heightPct =
                      bucket.count > 0
                        ? Math.max(14, Math.round((bucket.count / maxDayCount) * 100))
                        : 0;
                    return (
                      <div
                        key={bucket.dateLabel}
                        className="flex h-full flex-1 flex-col items-center justify-end gap-2"
                      >
                        <span className="text-xs font-medium text-fg-secondary tabular-nums">
                          {bucket.count}
                        </span>
                        <div className="flex h-32 w-full max-w-[40px] items-end">
                          {bucket.count > 0 ? (
                            <div
                              style={{ height: `${heightPct}%` }}
                              className="w-full rounded-[6px] bg-accent transition-all duration-150"
                            />
                          ) : (
                            <div className="h-[2px] w-full rounded-full bg-fg-muted/40" />
                          )}
                        </div>
                        <span className="text-xs font-medium text-fg-secondary">
                          {bucket.day}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Row 3: Pending AI MoMs + Overdue Follow-ups */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Card className="flex h-full flex-col lg:col-span-6">
            <CardHeader className="pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <CardTitle>MoMs awaiting approval</CardTitle>
                  <Badge variant={data.pendingMomsCount > 0 ? "warning" : "success"}>
                    {data.pendingMomsCount} pending
                  </Badge>
                </div>
                <CardDescription>AI-drafted minutes linked to meeting recordings</CardDescription>
              </div>
              <span className="inline-flex items-center gap-1 rounded-pill bg-live-soft px-2 py-0.5 text-[11px] font-medium text-live">
                <Sparkles className="h-3 w-3" strokeWidth={1.75} />
                AI Ready
              </span>
            </CardHeader>

            <CardContent className="flex-1 space-y-2.5 pt-1">
              {data.pendingMoms.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-control border border-border-subtle bg-surface px-6 py-8 text-center">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-accent-soft text-accent">
                    <FileText className="h-5 w-5" strokeWidth={1.6} />
                  </div>
                  <p className="mt-3 text-sm font-semibold text-fg-primary">
                    All caught up on meeting minutes
                  </p>
                  <p className="mt-1 max-w-sm text-[13px] text-fg-secondary">
                    Recorded calls with AI consent enabled will automatically generate draft MoMs here.
                  </p>
                </div>
              ) : (
                data.pendingMoms.map((mom) => (
                  <div
                    key={mom.id}
                    data-campaign={mom.colorId}
                    className="camp-border-l rounded-control border border-border-subtle bg-muted/40 p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate text-sm font-medium text-fg-primary">
                            {mom.meetingTitle}
                          </span>
                          {mom.campaignCode && (
                            <CampaignBadge code={mom.campaignCode} colorId={mom.colorId} />
                          )}
                        </div>
                        <div className="mt-1 text-xs text-fg-tertiary">
                          {mom.prospectCompany} · {mom.createdLabel}
                        </div>
                      </div>
                      <Button asChild size="sm" variant="secondary" className="h-8 text-xs">
                        <Link href={`/meetings?bookingId=${mom.bookingId}`}>Review</Link>
                      </Button>
                    </div>
                    <p className="mt-2 line-clamp-2 text-xs text-fg-secondary">{mom.summary}</p>
                    <div className="mt-2.5 flex items-center gap-3 font-mono text-[11px] text-fg-tertiary tabular-nums">
                      <span>{mom.decisionsCount} decisions</span>
                      <span>{mom.actionItemsCount} actions</span>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card className="flex h-full flex-col lg:col-span-6">
            <CardHeader className="pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <CardTitle>Overdue follow-ups</CardTitle>
                  <Badge variant={data.overdueFollowUps.length > 0 ? "danger" : "success"}>
                    {data.overdueFollowUps.length} overdue
                  </Badge>
                </div>
                <CardDescription>Open action items past their due date</CardDescription>
              </div>
              <Button asChild variant="ghost" size="sm" className="h-8 gap-1 text-xs">
                <Link href="/follow-ups">
                  View all
                  <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                </Link>
              </Button>
            </CardHeader>

            <CardContent className="flex-1 space-y-2 pt-1">
              {data.overdueFollowUps.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-control border border-border-subtle bg-surface px-6 py-8 text-center">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-accent-soft text-accent">
                    <CheckSquare className="h-5 w-5" strokeWidth={1.6} />
                  </div>
                  <p className="mt-3 text-sm font-semibold text-fg-primary">
                    Zero overdue follow-ups
                  </p>
                  <p className="mt-1 max-w-sm text-[13px] text-fg-secondary">
                    Action items extracted from MoMs or created in your Sales Portal appear here when due.
                  </p>
                </div>
              ) : (
                data.overdueFollowUps.map((item) => (
                  <Link
                    key={item.id}
                    href={`/meetings?bookingId=${item.bookingId}`}
                    className="flex items-start justify-between gap-3 rounded-control border border-border-subtle bg-muted/40 p-3 transition-colors hover:border-border-default hover:bg-subtle/50"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-fg-primary">{item.title}</p>
                      <p className="mt-0.5 text-xs text-fg-tertiary">
                        {item.prospectName}
                        {item.prospectCompany ? ` (${item.prospectCompany})` : ""} · Owner:{" "}
                        {item.ownerName}
                      </p>
                    </div>
                    <Badge variant="danger" className="shrink-0 font-mono text-[10px]">
                      {item.dueLabel}
                    </Badge>
                  </Link>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </PageTransition>
  );
}
