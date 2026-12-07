"use client";

import { PageTransition } from "@/components/motion/primitives";
import { CampaignStackedBar } from "@/features/dashboard/components/campaign-stacked-bar";
import { KpiCard } from "@/components/ui/kpi-card";
import { Activity, CalendarCheck2, TrendingUp } from "lucide-react";

export default function ReportsPage() {
  return (
    <PageTransition className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 lg:px-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-[-0.025em] text-fg-primary">Reports</h1>
        <p className="mt-1 text-sm text-fg-secondary">
          Campaign conversion funnel, show-rate velocity, and agent booking leaderboard.
        </p>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <KpiCard
          label="Monthly Bookings"
          value="248"
          delta="+19.2%"
          accentTone="accent"
          sparkline={[170, 184, 196, 210, 224, 236, 248]}
          icon={<CalendarCheck2 className="h-4 w-4" strokeWidth={1.5} />}
        />
        <KpiCard
          label="Show Rate"
          value="84.2%"
          delta="+4.6%"
          accentTone="success"
          sparkline={[76, 78, 79, 80, 82, 83, 84.2]}
          icon={<Activity className="h-4 w-4" strokeWidth={1.5} />}
        />
        <KpiCard
          label="Qualified Outcome"
          value="61.5%"
          delta="+3.1%"
          accentTone="live"
          sparkline={[54, 56, 57, 58, 59, 60, 61.5]}
          icon={<TrendingUp className="h-4 w-4" strokeWidth={1.5} />}
        />
      </div>
      <CampaignStackedBar />
    </PageTransition>
  );
}
