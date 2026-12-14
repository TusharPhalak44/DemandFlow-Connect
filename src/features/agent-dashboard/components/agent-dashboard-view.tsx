"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatInTimeZone } from "date-fns-tz";
import {
  Activity,
  ArrowUpRight,
  CalendarCheck2,
  CalendarClock,
  Check,
  Clock,
  Copy,
  Megaphone,
  TrendingUp,
} from "lucide-react";
import { PageTransition, StaggerList, StaggerItem } from "@/components/motion/primitives";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { useToast } from "@/components/ui/toast";
import { BookingDetailSheet } from "@/features/bookings/components/booking-detail-sheet";
import type { CampaignColorId } from "@/lib/tokens";
import type {
  AgentDashboardBooking,
  AgentDashboardData,
} from "../server/agent-dashboard-service";

const STATUS_BADGE: Record<
  string,
  { label: string; variant: "success" | "warning" | "danger" | "neutral" | "accent" }
> = {
  CONFIRMED: { label: "Confirmed", variant: "success" },
  COMPLETED: { label: "Completed", variant: "success" },
  NO_SHOW: { label: "No-show", variant: "warning" },
  CANCELLED: { label: "Cancelled", variant: "danger" },
  RESCHEDULED: { label: "Rescheduled", variant: "accent" },
};

export function AgentDashboardView({ data }: { data: AgentDashboardData }) {
  const router = useRouter();
  const { toast } = useToast();
  const [copiedSlug, setCopiedSlug] = React.useState<string | null>(null);
  const [selectedBookingId, setSelectedBookingId] = React.useState<string | null>(null);
  const [bookingTab, setBookingTab] = React.useState<"today" | "upcoming">("today");

  const tz = data.actor.timezone;

  const copyBookingLink = async (slug: string, code: string) => {
    const url = `${window.location.origin}/book/${slug}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedSlug(slug);
      toast({
        tone: "success",
        title: `Copied ${code} booking link`,
        description: url,
      });
      setTimeout(() => setCopiedSlug(null), 2000);
    } catch {
      toast({ tone: "warning", title: "Could not access clipboard" });
    }
  };

  const scopeHint =
    data.actor.role === "AGENT"
      ? "Scoped to campaigns you are assigned to"
      : data.actor.role === "CAMPAIGN_MANAGER"
        ? "Scoped to clients you manage"
        : data.actor.role === "REP"
          ? "Scoped to campaigns and meetings you host"
          : "Full TaRaj Global desk view";

  const activeBookings: AgentDashboardBooking[] =
    bookingTab === "today" ? data.todaysBookings : data.upcomingBookings;

  return (
    <PageTransition className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="accent">Agent Desk</Badge>
            <span className="text-xs text-fg-tertiary">{scopeHint}</span>
          </div>
          <h1 className="mt-1.5 text-[26px] leading-[1.25] font-semibold tracking-[-0.025em] text-fg-primary">
            Welcome back, {data.actor.name.split(" ")[0]}
          </h1>
          <p className="mt-0.5 text-sm text-fg-secondary">
            Launch campaign slot pickers, monitor today&apos;s bookings, and manage reschedules in one place.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant="code" className="text-[11px]">
            {tz}
          </Badge>
          <Button asChild variant="secondary" size="sm" className="gap-1.5">
            <Link href="/calendar">
              <CalendarCheck2 className="h-3.5 w-3.5" strokeWidth={1.5} />
              Master Calendar
            </Link>
          </Button>
        </div>
      </div>

      {/* KPI Strip — My Booking Stats */}
      <StaggerList className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StaggerItem>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs text-fg-tertiary">
                <span>Booked today</span>
                <CalendarClock className="h-4 w-4 text-accent" strokeWidth={1.5} />
              </div>
              <div className="mt-2 text-2xl font-semibold tracking-[-0.02em] text-fg-primary tabular-nums">
                {data.stats.bookedToday}
              </div>
              <div className="mt-1 text-[11px] text-fg-tertiary">
                {data.todaysBookings.length} scheduled on today&apos;s slate
              </div>
            </CardContent>
          </Card>
        </StaggerItem>

        <StaggerItem>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs text-fg-tertiary">
                <span>Booked last 7 days</span>
                <TrendingUp className="h-4 w-4 text-success" strokeWidth={1.5} />
              </div>
              <div className="mt-2 text-2xl font-semibold tracking-[-0.02em] text-fg-primary tabular-nums">
                {data.stats.bookedThisWeek}
              </div>
              <div className="mt-1 text-[11px] text-fg-tertiary">
                {data.stats.confirmedActive} active confirmed total
              </div>
            </CardContent>
          </Card>
        </StaggerItem>

        <StaggerItem>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs text-fg-tertiary">
                <span>Show rate</span>
                <CalendarCheck2 className="h-4 w-4 text-accent" strokeWidth={1.5} />
              </div>
              <div className="mt-2 text-2xl font-semibold tracking-[-0.02em] text-fg-primary tabular-nums">
                {data.stats.showRatePct !== null ? `${data.stats.showRatePct}%` : "—"}
              </div>
              <div className="mt-1 text-[11px] text-fg-tertiary tabular-nums">
                {data.stats.completedCount} completed · {data.stats.noShowCount} no-show
              </div>
            </CardContent>
          </Card>
        </StaggerItem>

        <StaggerItem>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs text-fg-tertiary">
                <span>Assigned campaigns</span>
                <Megaphone className="h-4 w-4 text-accent" strokeWidth={1.5} />
              </div>
              <div className="mt-2 text-2xl font-semibold tracking-[-0.02em] text-fg-primary tabular-nums">
                {data.campaigns.length}
              </div>
              <div className="mt-1 text-[11px] text-fg-tertiary tabular-nums">
                {data.stats.rescheduledOrCancelled} rescheduled / cancelled
              </div>
            </CardContent>
          </Card>
        </StaggerItem>
      </StaggerList>

      {/* My Campaigns with Booking Links */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>My Campaigns</CardTitle>
              <CardDescription>
                {data.actor.role === "AGENT"
                  ? "Only campaigns assigned to your agent seat are shown here."
                  : "Jump directly into any live campaign slot picker or copy its internal desk link."}
              </CardDescription>
            </div>
            <Badge variant="code">{data.campaigns.length} campaigns</Badge>
          </div>
        </CardHeader>
        <CardContent>
          {data.campaigns.length === 0 ? (
            <div className="rounded-control border border-dashed border-border-default p-6 text-center text-xs text-fg-tertiary">
              No campaigns are assigned to your account yet. Ask a Campaign Manager or Admin to add you under Campaign → Team.
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {data.campaigns.map((camp) => {
                const isCopied = copiedSlug === camp.bookingSlug;
                return (
                  <div
                    key={camp.id}
                    data-campaign={camp.colorId}
                    className="camp-border-l flex flex-col justify-between gap-3 rounded-control border border-border-subtle bg-surface/70 p-4 transition-colors hover:border-border-strong"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          data-campaign={camp.colorId}
                          className="camp-pill rounded-pill px-2 py-0.5 font-mono text-[11px] font-medium"
                        >
                          {camp.code}
                        </span>
                        <Badge
                          variant={camp.status === "LIVE" ? "success" : "neutral"}
                          className="text-[10px]"
                        >
                          {camp.status}
                        </Badge>
                      </div>
                      <div className="text-sm font-semibold text-fg-primary">
                        {camp.name}
                      </div>
                      <div className="text-xs text-fg-secondary">
                        {camp.clientCode} · {camp.clientName}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] text-fg-tertiary tabular-nums">
                        <span>{camp.durationMin}m</span>
                        <span>·</span>
                        <span>{camp.bufferBefore}m buffer</span>
                        <span>·</span>
                        <span>{camp.repsCount} reps</span>
                        <span>·</span>
                        <span>{camp.bookingsCount} bookings</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <Button asChild size="sm" className="flex-1 gap-1.5">
                        <Link href={`/book/${camp.bookingSlug}`}>
                          <span>Book slot</span>
                          <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                        </Link>
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        className="gap-1.5"
                        onClick={() => copyBookingLink(camp.bookingSlug, camp.code)}
                      >
                        {isCopied ? (
                          <Check className="h-3.5 w-3.5 text-success" strokeWidth={1.75} />
                        ) : (
                          <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
                        )}
                        <span className="sr-only sm:not-sr-only">Copy</span>
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Bottom Bento: Today's Bookings + Recent Activity */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle>
                  {bookingTab === "today" ? "Today's Bookings" : "Upcoming 7 Days"}
                </CardTitle>
                <CardDescription>
                  Click any booking to open details, reschedule, cancel, or record attendance.
                </CardDescription>
              </div>
              <div className="flex items-center gap-1 rounded-control border border-border-subtle bg-subtle/40 p-0.5">
                <button
                  type="button"
                  onClick={() => setBookingTab("today")}
                  className={`rounded-control px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    bookingTab === "today"
                      ? "bg-surface text-fg-primary shadow-xs"
                      : "text-fg-tertiary hover:text-fg-primary"
                  }`}
                >
                  Today ({data.todaysBookings.length})
                </button>
                <button
                  type="button"
                  onClick={() => setBookingTab("upcoming")}
                  className={`rounded-control px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    bookingTab === "upcoming"
                      ? "bg-surface text-fg-primary shadow-xs"
                      : "text-fg-tertiary hover:text-fg-primary"
                  }`}
                >
                  Upcoming ({data.upcomingBookings.length})
                </button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {activeBookings.length === 0 ? (
              <div className="rounded-control border border-dashed border-border-default p-8 text-center text-xs text-fg-tertiary">
                {bookingTab === "today"
                  ? "No bookings scheduled for today in your campaigns."
                  : "No upcoming confirmed bookings in the next 7 days."}
              </div>
            ) : (
              <div className="space-y-2">
                {activeBookings.map((b) => {
                  const statusMeta = STATUS_BADGE[b.status] ?? {
                    label: b.status,
                    variant: "neutral" as const,
                  };
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setSelectedBookingId(b.id)}
                      className="group flex w-full flex-wrap items-center justify-between gap-3 rounded-control border border-border-subtle bg-surface/70 px-3.5 py-3 text-left transition-colors hover:border-border-strong hover:bg-subtle/50 cursor-pointer"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="shrink-0 font-mono text-xs font-semibold text-fg-primary tabular-nums">
                          {formatInTimeZone(new Date(b.startAt), tz, "HH:mm")}
                          <div className="text-[10px] font-normal text-fg-tertiary">
                            {formatInTimeZone(new Date(b.startAt), tz, "MMM d")}
                          </div>
                        </div>

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="truncate text-sm font-medium text-fg-primary">
                              {b.prospectName}
                            </span>
                            {b.company && (
                              <span className="truncate text-xs text-fg-tertiary">
                                · {b.company}
                              </span>
                            )}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-2">
                            <span
                              data-campaign={b.campaignColorId}
                              className="camp-pill rounded-pill px-2 py-0.5 font-mono text-[10px] font-medium"
                            >
                              {b.campaignCode}
                            </span>
                            <span className="truncate text-xs text-fg-secondary">
                              {b.campaignName}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2.5">
                        <div className="hidden items-center gap-1.5 sm:flex">
                          <Avatar
                            name={b.hostName}
                            colorId={((b.hostAvatarColor % 12) || 1) as CampaignColorId}
                            size="xs"
                          />
                          <span className="text-xs text-fg-secondary">{b.hostName}</span>
                        </div>
                        <Badge variant={statusMeta.variant} className="text-[10px]">
                          {statusMeta.label}
                        </Badge>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent Activity */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle>Recent Activity</CardTitle>
              <Activity className="h-4 w-4 text-fg-tertiary" strokeWidth={1.5} />
            </div>
            <CardDescription>Live audit log across your booking desk.</CardDescription>
          </CardHeader>
          <CardContent>
            {data.recentActivity.length === 0 ? (
              <div className="rounded-control border border-dashed border-border-default p-6 text-center text-xs text-fg-tertiary">
                Booking events will appear here as meetings are created, rescheduled, or updated.
              </div>
            ) : (
              <div className="space-y-2">
                {data.recentActivity.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedBookingId(item.entityId)}
                    className="flex w-full items-start justify-between gap-2 rounded-control border border-border-subtle bg-surface/60 px-3 py-2 text-left transition-colors hover:border-border-strong cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-xs font-medium text-fg-primary">
                        {item.summary}
                      </div>
                      <div className="mt-0.5 text-[11px] text-fg-tertiary">
                        {item.actorName}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1 font-mono text-[10px] text-fg-tertiary tabular-nums">
                      <Clock className="h-3 w-3" strokeWidth={1.5} />
                      {formatInTimeZone(new Date(item.createdAt), tz, "MMM d HH:mm")}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Shared Booking Detail Side Sheet */}
      <BookingDetailSheet
        bookingId={selectedBookingId}
        viewerTimezone={tz}
        onClose={() => setSelectedBookingId(null)}
        onMutated={() => router.refresh()}
      />
    </PageTransition>
  );
}
