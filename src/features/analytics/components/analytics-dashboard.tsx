"use client";

import * as React from "react";
import {
  Activity,
  CalendarCheck2,
  Clock,
  Download,
  Loader2,
  TrendingUp,
} from "lucide-react";
import { PageTransition } from "@/components/motion/primitives";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { KpiCard } from "@/components/ui/kpi-card";
import { AnimatedTabs } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import type {
  AnalyticsMetricBucket,
  AnalyticsReport,
} from "../lib/compute-analytics";
import type { AnalyticsPageData } from "../server/analytics-service";

const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
const HOURS = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20] as const;

export function AnalyticsDashboard({
  initialData,
  viewerTimezone,
}: {
  initialData: AnalyticsPageData;
  viewerTimezone: string;
}) {
  const { toast } = useToast();
  const [report, setReport] = React.useState<AnalyticsReport>(initialData.report);
  const [fromDate, setFromDate] = React.useState("");
  const [toDate, setToDate] = React.useState("");
  const [clientId, setClientId] = React.useState("");
  const [campaignId, setCampaignId] = React.useState("");
  const [repId, setRepId] = React.useState("");
  const [agentId, setAgentId] = React.useState("");
  const [tab, setTab] = React.useState<"client" | "campaign" | "rep" | "agent">(
    "campaign",
  );
  const [loading, setLoading] = React.useState(false);

  const buildQueryString = React.useCallback(
    (overrides?: { from?: string; to?: string }) => {
      const qs = new URLSearchParams();
      const f = overrides?.from !== undefined ? overrides.from : fromDate;
      const t = overrides?.to !== undefined ? overrides.to : toDate;
      if (f) qs.set("from", f);
      if (t) qs.set("to", t);
      if (clientId) qs.set("clientId", clientId);
      if (campaignId) qs.set("campaignId", campaignId);
      if (repId) qs.set("repId", repId);
      if (agentId) qs.set("agentId", agentId);
      qs.set("tz", viewerTimezone);
      return qs.toString();
    },
    [fromDate, toDate, clientId, campaignId, repId, agentId, viewerTimezone],
  );

  const fetchFiltered = React.useCallback(
    async (overrides?: { from?: string; to?: string }) => {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/reports/analytics?${buildQueryString(overrides)}`,
        );
        if (res.ok) {
          const data = (await res.json()) as AnalyticsPageData;
          setReport(data.report);
        } else {
          toast({
            tone: "danger",
            title: "Could not refresh analytics",
            description: "Please retry applying your filters.",
          });
        }
      } finally {
        setLoading(false);
      }
    },
    [buildQueryString, toast],
  );

  const applyRangePreset = (days: number | null) => {
    if (days === null) {
      setFromDate("");
      setToDate("");
      void fetchFiltered({ from: "", to: "" });
      return;
    }
    const end = new Date();
    const start = new Date(Date.now() - days * 86_400_000);
    const f = start.toISOString().slice(0, 10);
    const t = end.toISOString().slice(0, 10);
    setFromDate(f);
    setToDate(t);
    void fetchFiltered({ from: f, to: t });
  };

  const activeRows: AnalyticsMetricBucket[] =
    tab === "client"
      ? report.byClient
      : tab === "campaign"
        ? report.byCampaign
        : tab === "rep"
          ? report.byRep
          : report.byAgent;

  const maxSlotCount = Math.max(
    1,
    ...report.busiestSlots.map((slot) => slot.count),
  );
  const slotMap = new Map(
    report.busiestSlots.map((s) => [`${s.dayIndex}-${s.hour}`, s.count]),
  );

  return (
    <PageTransition className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[26px] leading-[1.25] font-semibold tracking-[-0.025em] text-fg-primary">
            Reports &amp; Analytics
          </h1>
          <p className="mt-1 text-sm text-fg-secondary">
            Live meeting funnel across clients, campaigns, reps, and agents —
            show rate, conversion, lead time, and busiest slots.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => applyRangePreset(7)}
          >
            7d
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => applyRangePreset(30)}
          >
            30d
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => applyRangePreset(90)}
          >
            90d
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => applyRangePreset(null)}
          >
            All time
          </Button>
          <Button size="sm" variant="primary" asChild>
            <a href={`/api/reports/export?${buildQueryString()}`} download>
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </a>
          </Button>
        </div>
      </div>

      {/* Filter Controls */}
      <Card>
        <CardContent
          className={cn(
            "grid grid-cols-1 gap-2.5 p-4 sm:grid-cols-2",
            initialData.viewerRole === "CLIENT_VIEWER"
              ? "lg:grid-cols-6"
              : "lg:grid-cols-7",
          )}
        >
          <Input
            type="date"
            aria-label="From date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="h-9 text-xs"
          />
          <Input
            type="date"
            aria-label="To date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="h-9 text-xs"
          />
          {initialData.viewerRole !== "CLIENT_VIEWER" && (
            <select
              aria-label="Filter by client"
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
              className="surface-neu-inset h-9 w-full rounded-control border border-border-subtle px-2.5 text-xs text-fg-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
            >
              <option value="">All clients</option>
              {initialData.filters.clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          )}
          <select
            aria-label="Filter by campaign"
            value={campaignId}
            onChange={(e) => setCampaignId(e.target.value)}
            className="surface-neu-inset h-9 w-full rounded-control border border-border-subtle px-2.5 text-xs text-fg-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
          >
            <option value="">All campaigns</option>
            {initialData.filters.campaigns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by rep"
            value={repId}
            onChange={(e) => setRepId(e.target.value)}
            className="surface-neu-inset h-9 w-full rounded-control border border-border-subtle px-2.5 text-xs text-fg-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
          >
            <option value="">All reps</option>
            {initialData.filters.reps.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by agent"
            value={agentId}
            onChange={(e) => setAgentId(e.target.value)}
            className="surface-neu-inset h-9 w-full rounded-control border border-border-subtle px-2.5 text-xs text-fg-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
          >
            <option value="">All agents</option>
            {initialData.filters.agents.map((a) => (
              <option key={a.id} value={a.id}>
                {a.label}
              </option>
            ))}
          </select>
          <Button
            size="sm"
            variant="primary"
            disabled={loading}
            onClick={() => fetchFiltered()}
            className="h-9"
          >
            {loading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              "Apply filters"
            )}
          </Button>
        </CardContent>
      </Card>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Total Booked"
          value={String(report.summary.booked)}
          delta={`${report.summary.held} held · ${report.summary.noShow} no-show`}
          deltaTone={report.summary.booked > 0 ? "positive" : "neutral"}
          accentTone="accent"
          icon={<CalendarCheck2 className="h-4 w-4" strokeWidth={1.5} />}
        />
        <KpiCard
          label="Show Rate"
          value={`${report.summary.showRatePct}%`}
          delta={`${report.summary.cancelled} cancelled`}
          deltaTone={report.summary.showRatePct >= 75 ? "positive" : "neutral"}
          accentTone="success"
          icon={<Activity className="h-4 w-4" strokeWidth={1.5} />}
        />
        <KpiCard
          label="Conversion Rate"
          value={`${report.summary.conversionRatePct}%`}
          delta={`${report.summary.converted} qualified / held`}
          deltaTone={report.summary.conversionRatePct > 0 ? "positive" : "neutral"}
          accentTone="live"
          icon={<TrendingUp className="h-4 w-4" strokeWidth={1.5} />}
        />
        <KpiCard
          label="Avg Lead Time"
          value={`${report.summary.avgLeadTimeHours}h`}
          delta={`Median ${report.summary.medianLeadTimeHours}h`}
          deltaTone="neutral"
          accentTone="warning"
          icon={<Clock className="h-4 w-4" strokeWidth={1.5} />}
        />
      </div>

      {/* Breakdown Table */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle className="text-base">Performance Breakdown</CardTitle>
            <AnimatedTabs
              layoutGroupId="analytics-breakdown-tabs"
              value={
                initialData.viewerRole === "CLIENT_VIEWER" && tab === "client"
                  ? "campaign"
                  : tab
              }
              onChange={(v) => setTab(v as typeof tab)}
              items={[
                ...(initialData.viewerRole !== "CLIENT_VIEWER"
                  ? [{ value: "client", label: "By Client", count: report.byClient.length }]
                  : []),
                { value: "campaign", label: "By Campaign", count: report.byCampaign.length },
                { value: "rep", label: "By Rep", count: report.byRep.length },
                { value: "agent", label: "By Agent", count: report.byAgent.length },
              ]}
            />
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {activeRows.length === 0 ? (
            <p className="py-8 text-center text-xs text-fg-tertiary">
              No bookings found for the current filters.
            </p>
          ) : (
            <table className="w-full min-w-[640px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border-subtle text-[11px] uppercase tracking-wider text-fg-tertiary">
                  <th className="py-2.5 pr-3 font-semibold">Name</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Booked</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Held</th>
                  <th className="px-3 py-2.5 text-right font-semibold">No-Show</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Show Rate</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Conversion</th>
                  <th className="py-2.5 pl-3 text-right font-semibold">Lead Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {activeRows.map((row) => (
                  <tr key={row.id} className="h-[60px] transition-colors hover:bg-accent-soft">
                    <td className="py-3 pr-3 font-medium text-fg-primary">
                      {row.label}
                    </td>
                    <td className="px-3 py-3 text-right font-medium tabular-nums text-fg-primary">
                      {row.booked}
                    </td>
                    <td className="px-3 py-3 text-right font-medium tabular-nums text-success">
                      {row.held}
                    </td>
                    <td className="px-3 py-3 text-right font-medium tabular-nums text-warning">
                      {row.noShow}
                    </td>
                    <td className="px-3 py-3 text-right font-medium tabular-nums text-fg-primary">
                      {row.showRatePct}%
                    </td>
                    <td className="px-3 py-3 text-right font-medium tabular-nums text-accent">
                      {row.conversionRatePct}%
                    </td>
                    <td className="py-3 pl-3 text-right tabular-nums text-fg-secondary">
                      {row.avgLeadTimeHours}h
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      {/* Busiest Slots Heatmap */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base">
                Busiest Booking Slots ({viewerTimezone})
              </CardTitle>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {report.topSlots.map((slot) => (
                <Badge key={slot.label} variant="accent" className="font-mono text-[11px]">
                  {slot.label} ({slot.count})
                </Badge>
              ))}
            </div>
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <div className="min-w-[600px] space-y-1.5">
            <div className="grid grid-cols-[44px_repeat(13,minmax(0,1fr))] gap-1 text-center font-mono text-[10px] text-fg-tertiary">
              <div />
              {HOURS.map((h) => (
                <div key={h}>{String(h).padStart(2, "0")}h</div>
              ))}
            </div>
            {DAY_LABELS.map((day, dIdx) => (
              <div key={day} className="grid grid-cols-[44px_repeat(13,minmax(0,1fr))] items-center gap-1">
                <div className="text-[11px] font-medium text-fg-secondary">
                  {day}
                </div>
                {HOURS.map((h) => {
                  const count = slotMap.get(`${dIdx}-${h}`) ?? 0;
                  const ratio = count / maxSlotCount;
                  return (
                    <div
                      key={`${dIdx}-${h}`}
                      title={`${day} ${String(h).padStart(2, "0")}:00 — ${count} booking(s)`}
                      className={cn(
                        "flex h-7 items-center justify-center rounded-sm border text-[11px] tabular-nums",
                        count === 0
                          ? "border-border-subtle bg-subtle/20 text-fg-tertiary/40"
                          : ratio >= 0.7
                            ? "border-accent bg-accent text-accent-foreground font-semibold"
                            : ratio >= 0.35
                              ? "border-accent/50 bg-accent-soft text-fg-primary font-medium"
                              : "border-live-border bg-live-soft text-live",
                      )}
                    >
                      {count > 0 ? count : "·"}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </PageTransition>
  );
}
