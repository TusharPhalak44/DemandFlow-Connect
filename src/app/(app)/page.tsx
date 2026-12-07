"use client";

import * as React from "react";
import Link from "next/link";
import {
  Activity,
  CalendarCheck2,
  CalendarClock,
  Clock,
  Globe,
  Layers,
  RefreshCw,
  SlidersHorizontal,
} from "lucide-react";
import { PageTransition } from "@/components/motion/primitives";
import { KpiCard } from "@/components/ui/kpi-card";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { KpiCardSkeleton, Skeleton, TimelineSkeleton } from "@/components/ui/skeleton";
import { Sheet } from "@/components/ui/sheet";
import { MeetingsTimeline } from "@/features/dashboard/components/meetings-timeline";
import { CampaignStackedBar } from "@/features/dashboard/components/campaign-stacked-bar";
import { PendingMoMsCard } from "@/features/dashboard/components/pending-moms-card";
import { OverdueFollowUpsCard } from "@/features/dashboard/components/overdue-followups-card";
import { cn } from "@/lib/utils";

type DashboardViewState = "live" | "loading" | "empty" | "error";

const IS_DEV = process.env.NODE_ENV !== "production";

export default function HomeDashboardPage() {
  const [viewState, setViewState] = React.useState<DashboardViewState>("live");
  const [devDrawerOpen, setDevDrawerOpen] = React.useState(false);

  return (
    <PageTransition className="pb-12">
      {/* Atmospheric Hero Header */}
      <section className="hero-glow border-b border-border-subtle px-4 py-6 lg:px-8 lg:py-7">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
          <div className="min-w-0 max-w-xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-fg-tertiary">
              <span className="font-mono uppercase tracking-wider">Command Desk</span>
              <span>·</span>
              <span className="font-mono tabular-nums">Mon, Dec 7, 2026</span>
              <span>·</span>
              <span className="text-fg-secondary">4 live client campaigns</span>
            </div>
            <h1 className="mt-1.5 text-2xl font-semibold tracking-[-0.025em] text-fg-primary sm:text-[26px]">
              Good evening, Tushar
            </h1>
            <p className="mt-1 text-sm text-fg-secondary">
              One call is live right now, 3 MoMs await host sign-off, and your team is tracking at{" "}
              <span className="font-mono font-medium text-fg-primary tabular-nums">84.2%</span>{" "}
              show rate this week.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <Button asChild variant="secondary" size="sm" className="gap-1.5">
              <Link href="/meet/arjun-mehta/discovery-30">
                <Globe className="h-3.5 w-3.5" strokeWidth={1.5} />
                Public page
              </Link>
            </Button>

            <Button asChild size="sm" className="gap-1.5">
              <Link href="/book/1010-02-x7k2p">
                <CalendarClock className="h-3.5 w-3.5" strokeWidth={1.75} />
                Book 1010-02
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Main Bento Container */}
      <div className="mx-auto max-w-[1440px] space-y-6 px-4 pt-6 lg:px-8">
        {viewState === "loading" && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <KpiCardSkeleton />
              <KpiCardSkeleton />
              <KpiCardSkeleton />
              <KpiCardSkeleton />
            </div>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <Card className="p-5 lg:col-span-7">
                <Skeleton className="mb-4 h-4 w-40" />
                <TimelineSkeleton />
              </Card>
              <Card className="p-5 lg:col-span-5">
                <Skeleton className="mb-4 h-4 w-44" />
                <Skeleton className="h-56 w-full" />
              </Card>
            </div>
          </div>
        )}

        {viewState === "empty" && (
          <Card>
            <CardContent className="p-8">
              <EmptyState
                variant="calendar"
                title="Your command centre is clear for today"
                description="No campaign meetings are scheduled yet. Create your first client campaign or open an agent booking desk to start filling rep calendars."
                action={
                  <Button asChild size="sm">
                    <Link href="/book/1010-02-x7k2p">Open agent booking desk</Link>
                  </Button>
                }
                secondaryAction={
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setViewState("live")}
                  >
                    Load seeded demo data
                  </Button>
                }
              />
            </CardContent>
          </Card>
        )}

        {viewState === "error" && (
          <Card>
            <CardContent className="p-8">
              <EmptyState
                variant="error"
                title="Calendar sync temporarily unreachable"
                description="We could not refresh Google Calendar free/busy blocks in the last 60 seconds. Cached availability remains active; retry to reconnect."
                action={
                  <Button
                    size="sm"
                    onClick={() => setViewState("live")}
                    className="gap-1.5"
                  >
                    <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} />
                    Retry sync
                  </Button>
                }
              />
            </CardContent>
          </Card>
        )}

        {viewState === "live" && (
          <>
            {/* Row 1: KPI Strip */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <KpiCard
                label="Show Rate (7d)"
                value="84.2%"
                delta="+4.6%"
                deltaTone="positive"
                footnote="vs prior 7d"
                accentTone="success"
                sparkline={[74, 77, 76, 79, 81, 83, 84.2]}
                icon={<Activity className="h-4 w-4" strokeWidth={1.5} />}
              />
              <KpiCard
                label="Bookings This Week"
                value="64"
                delta="+14.3%"
                deltaTone="positive"
                footnote="of 76 goal"
                accentTone="accent"
                sparkline={[41, 46, 52, 49, 58, 61, 64]}
                icon={<CalendarCheck2 className="h-4 w-4" strokeWidth={1.5} />}
              />
              <KpiCard
                label="Live Campaigns"
                value="8"
                delta="4 clients"
                deltaTone="neutral"
                footnote="0 conflicts"
                accentTone="live"
                sparkline={[5, 6, 6, 7, 7, 8, 8]}
                icon={<Layers className="h-4 w-4" strokeWidth={1.5} />}
              />
              <KpiCard
                label="Avg Lead Time"
                value="2.4d"
                delta="-0.6d"
                deltaTone="positive"
                footnote="faster booking"
                accentTone="warning"
                sparkline={[3.4, 3.2, 3.1, 2.9, 2.7, 2.5, 2.4]}
                icon={<Clock className="h-4 w-4" strokeWidth={1.5} />}
              />
            </div>

            {/* Row 2: Today's Meetings Timeline + Weekly Bookings by Campaign */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <MeetingsTimeline />
              </div>
              <div className="lg:col-span-5">
                <CampaignStackedBar />
              </div>
            </div>

            {/* Row 3: MoMs Awaiting Approval + Overdue Follow-ups */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div className="lg:col-span-6">
                <PendingMoMsCard />
              </div>
              <div className="lg:col-span-6">
                <OverdueFollowUpsCard />
              </div>
            </div>
          </>
        )}
      </div>

      {/* Dev-only State QA Drawer (hidden in production builds) */}
      {IS_DEV && (
        <>
          <button
            type="button"
            onClick={() => setDevDrawerOpen(true)}
            aria-label="Open Dev QA State Drawer"
            className="surface-glass fixed right-4 bottom-4 z-40 inline-flex items-center gap-1.5 rounded-pill border border-border-default px-3 py-1.5 font-mono text-[11px] font-medium text-fg-secondary transition-colors hover:text-fg-primary cursor-pointer"
          >
            <SlidersHorizontal className="h-3 w-3 text-accent" strokeWidth={1.75} />
            <span>QA: {viewState}</span>
          </button>

          <Sheet
            open={devDrawerOpen}
            onOpenChange={setDevDrawerOpen}
            title="Dev QA · Dashboard States"
            description="Hidden in production builds. Also available permanently on /design-system."
          >
            <div className="space-y-3">
              <p className="text-xs text-fg-secondary">
                Switch the Home Dashboard between live seeded data, content-shaped skeletons, empty, and error states.
              </p>
              <div className="grid grid-cols-2 gap-2">
                {(["live", "loading", "empty", "error"] as const).map((state) => (
                  <button
                    key={state}
                    type="button"
                    onClick={() => {
                      setViewState(state);
                      setDevDrawerOpen(false);
                    }}
                    className={cn(
                      "rounded-control border px-3 py-2 text-xs font-medium capitalize transition-colors cursor-pointer",
                      viewState === state
                        ? "border-accent bg-accent-soft text-accent"
                        : "border-border-subtle bg-muted/40 text-fg-secondary hover:border-border-default hover:text-fg-primary",
                    )}
                  >
                    {state}
                  </button>
                ))}
              </div>
            </div>
          </Sheet>
        </>
      )}
    </PageTransition>
  );
}
