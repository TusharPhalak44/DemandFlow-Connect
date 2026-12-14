"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { formatInTimeZone } from "date-fns-tz";
import {
  Activity,
  BarChart3,
  CalendarCheck2,
  CheckCircle2,
  Download,
  Lock,
  Megaphone,
  Sparkles,
} from "lucide-react";
import { PageTransition } from "@/components/motion/primitives";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { KpiCard } from "@/components/ui/kpi-card";
import { AnimatedTabs } from "@/components/ui/tabs";
import type { getClientPortalData } from "../server/portal-service";

type PortalData = Awaited<ReturnType<typeof getClientPortalData>>;

export function ClientPortalView({ data }: { data: PortalData }) {
  const router = useRouter();
  const [tab, setTab] = React.useState<
    "campaigns" | "bookings" | "moms" | "reports"
  >("moms");

  return (
    <PageTransition className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 lg:px-8">
      {/* White-Label Client Header Banner */}
      <div className="surface-card flex flex-wrap items-center justify-between gap-4 rounded-card p-5">
        <div className="flex min-w-0 items-center gap-3.5">
          {data.client.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={data.client.logoUrl}
              alt={`${data.client.name} logo`}
              className="h-11 w-11 rounded-control border border-border-subtle bg-canvas object-contain p-1.5"
            />
          ) : (
            <div
              data-campaign={data.client.brandColorId}
              className="camp-pill flex h-11 w-11 shrink-0 items-center justify-center rounded-control font-mono text-sm font-bold"
            >
              {data.client.code}
            </div>
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="min-w-0 break-words text-[26px] leading-[1.25] font-semibold tracking-[-0.025em] text-fg-primary">
                {data.client.portalTitle}
              </h1>
              <Badge variant="neutral" className="text-[10px]">
                <Lock className="mr-1 h-3 w-3" />
                Read-only Portal
              </Badge>
            </div>
            <p className="mt-0.5 text-xs text-fg-secondary">
              {data.client.code} · {data.client.name}
              {data.client.industry ? ` (${data.client.industry})` : ""} ·
              Powered by {data.client.orgName}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {data.availableClients.length > 1 && (
            <select
              aria-label="Preview client portal"
              value={data.client.id}
              onChange={(e) =>
                router.push(`/portal?clientId=${encodeURIComponent(e.target.value)}`)
              }
              className="surface-neu-inset h-9 rounded-control border border-border-subtle px-3 text-xs text-fg-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
            >
              {data.availableClients.map((c) => (
                <option key={c.id} value={c.id}>
                  Preview: {c.code} · {c.name}
                </option>
              ))}
            </select>
          )}
          <Button size="sm" variant="secondary" asChild>
            <a
              href={`/api/reports/export?clientId=${encodeURIComponent(data.client.id)}&tz=${encodeURIComponent(data.viewerTimezone)}`}
              download
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV Report
            </a>
          </Button>
        </div>
      </div>

      {/* Client-Scoped KPI Cards */}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Active Campaigns"
          value={String(data.campaigns.length)}
          delta={data.client.code}
          deltaTone="neutral"
          accentTone="accent"
          icon={<Megaphone className="h-4 w-4" strokeWidth={1.5} />}
        />
        <KpiCard
          label="Meetings Booked"
          value={String(data.analytics.summary.booked)}
          delta={`${data.analytics.summary.held} held`}
          deltaTone={data.analytics.summary.booked > 0 ? "positive" : "neutral"}
          accentTone="live"
          icon={<CalendarCheck2 className="h-4 w-4" strokeWidth={1.5} />}
        />
        <KpiCard
          label="Show Rate"
          value={`${data.analytics.summary.showRatePct}%`}
          delta={`${data.analytics.summary.noShow} no-show`}
          deltaTone={data.analytics.summary.showRatePct >= 75 ? "positive" : "neutral"}
          accentTone="success"
          icon={<Activity className="h-4 w-4" strokeWidth={1.5} />}
        />
        <KpiCard
          label="Approved MoMs"
          value={String(data.approvedMoms.length)}
          delta="Client-approved only"
          deltaTone="neutral"
          accentTone="warning"
          icon={<Sparkles className="h-4 w-4" strokeWidth={1.5} />}
        />
      </div>

      <div className="max-w-full overflow-x-auto pb-1">
        <AnimatedTabs
          layoutGroupId="client-portal-tabs"
          value={tab}
          onChange={(v) => setTab(v as typeof tab)}
          items={[
            { value: "moms", label: "Approved MoMs", count: data.approvedMoms.length },
            { value: "bookings", label: "Bookings", count: data.bookings.length },
            { value: "campaigns", label: "Campaigns", count: data.campaigns.length },
            { value: "reports", label: "Reports" },
          ]}
        />
      </div>

      {/* TAB: APPROVED MoMs */}
      {tab === "moms" && (
        <div className="space-y-4">
          {data.approvedMoms.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-xs text-fg-tertiary">
                No host-approved Minutes of Meeting have been published for{" "}
                {data.client.name} yet. Draft notes remain private until
                approved.
              </CardContent>
            </Card>
          ) : (
            data.approvedMoms.map((mom) => (
              <Card key={mom.id}>
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <CardTitle className="text-base">
                        {mom.campaignLabel} — {mom.contactName}
                      </CardTitle>
                      <p className="mt-0.5 text-xs text-fg-secondary">
                        Host: {mom.hostName} ·{" "}
                        {formatInTimeZone(
                          new Date(mom.meetingDateIso),
                          data.viewerTimezone,
                          "EEE, MMM d, yyyy · h:mm a",
                        )}{" "}
                        ({data.viewerTimezone})
                      </p>
                    </div>
                    <Badge variant="success">
                      <CheckCircle2 className="mr-1 h-3 w-3" />
                      Approved MoM
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4 text-xs">
                  <div>
                    <div className="font-semibold text-fg-primary">
                      Executive Summary
                    </div>
                    <p className="mt-1 leading-relaxed text-fg-secondary">
                      {mom.summary}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div>
                      <div className="font-semibold text-fg-primary">
                        Key Discussion Points
                      </div>
                      <ul className="mt-1 list-disc space-y-1 pl-4 text-fg-secondary">
                        {mom.keyPoints.map((kp, i) => (
                          <li key={`kp-${i}`}>{kp}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <div className="font-semibold text-fg-primary">
                        Decisions &amp; Next Steps
                      </div>
                      <ul className="mt-1 list-disc space-y-1 pl-4 text-fg-secondary">
                        {[...mom.decisions, ...mom.nextSteps].map((d, i) => (
                          <li key={`dec-${i}`}>{d}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {mom.actionItems.length > 0 && (
                    <div className="surface-neu-inset rounded-control border border-border-subtle/70 p-3">
                      <div className="font-semibold text-fg-primary">
                        Action Items ({mom.actionItems.filter((a) => a.completed).length}/
                        {mom.actionItems.length})
                      </div>
                      <div className="mt-2 space-y-1.5">
                        {mom.actionItems.map((it) => (
                          <div
                            key={it.id}
                            className="flex flex-wrap items-center justify-between gap-2 text-fg-secondary"
                          >
                            <span>
                              {it.completed ? "✓ " : "○ "}
                              {it.title}
                            </span>
                            <span className="font-mono text-[11px] text-fg-tertiary">
                              {it.ownerName}
                              {it.dueDate ? ` · ${it.dueDate}` : ""}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}

      {/* TAB: BOOKINGS */}
      {tab === "bookings" && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Client Bookings ({data.bookings.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-border-subtle">
            {data.bookings.length === 0 ? (
              <p className="py-8 text-center text-xs text-fg-tertiary">
                No bookings recorded yet for {data.client.name}.
              </p>
            ) : (
              data.bookings.map((b) => (
                <div
                  key={b.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      {b.campaignCode && (
                        <span
                          data-campaign={b.colorId}
                          className="camp-pill rounded-pill px-2 py-0.5 font-mono text-[10px]"
                        >
                          {b.campaignCode}
                        </span>
                      )}
                      <span className="font-semibold text-fg-primary">
                        {b.contactName}
                        {b.contactCompany ? ` (${b.contactCompany})` : ""}
                      </span>
                    </div>
                    <div className="mt-1 text-fg-secondary">
                      Host: {b.hostName} ·{" "}
                      {formatInTimeZone(
                        new Date(b.startAt),
                        data.viewerTimezone,
                        "EEE, MMM d · h:mm a",
                      )}{" "}
                      ({data.viewerTimezone})
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {b.hasApprovedMom && (
                      <Badge variant="accent" className="text-[10px]">
                        Approved MoM
                      </Badge>
                    )}
                    <Badge variant="neutral">{b.status}</Badge>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}

      {/* TAB: CAMPAIGNS */}
      {tab === "campaigns" &&
        (data.campaigns.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center text-xs text-fg-tertiary">
              No active campaigns have been configured for {data.client.name} yet.
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {data.campaigns.map((camp) => (
              <Card key={camp.id}>
                <CardContent className="space-y-2.5 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      data-campaign={camp.colorId}
                      className="camp-pill rounded-pill px-2 py-0.5 font-mono text-xs font-semibold"
                    >
                      {camp.code}
                    </span>
                    <Badge variant={camp.status === "LIVE" ? "success" : "neutral"}>
                      {camp.status}
                    </Badge>
                  </div>
                  <div className="text-sm font-semibold text-fg-primary">
                    {camp.name}
                  </div>
                  <div className="text-xs text-fg-secondary">
                    {camp.bookingCount} total booking
                    {camp.bookingCount === 1 ? "" : "s"}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ))}

      {/* TAB: REPORTS */}
      {tab === "reports" && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <BarChart3 className="h-4 w-4 text-accent" />
              Campaign Performance Summary
            </CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            {data.analytics.byCampaign.length === 0 ? (
              <p className="py-8 text-center text-xs text-fg-tertiary">
                No analytics data yet for {data.client.name}.
              </p>
            ) : (
              <table className="w-full min-w-[560px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-border-subtle text-[11px] uppercase tracking-wider text-fg-tertiary">
                    <th className="py-2 pr-3">Campaign</th>
                    <th className="px-3 py-2 text-right">Booked</th>
                    <th className="px-3 py-2 text-right">Held</th>
                    <th className="px-3 py-2 text-right">No-Show</th>
                    <th className="px-3 py-2 text-right">Show Rate</th>
                    <th className="py-2 pl-3 text-right">Avg Lead Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {data.analytics.byCampaign.map((row) => (
                    <tr key={row.id}>
                      <td className="py-2.5 pr-3 font-medium text-fg-primary">
                        {row.label}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono">
                        {row.booked}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-success">
                        {row.held}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-warning">
                        {row.noShow}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono">
                        {row.showRatePct}%
                      </td>
                      <td className="py-2.5 pl-3 text-right font-mono text-fg-secondary">
                        {row.avgLeadTimeHours}h
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>
      )}
    </PageTransition>
  );
}
