"use client";

import { PageTransition } from "@/components/motion/primitives";
import { OverdueFollowUpsCard } from "@/features/dashboard/components/overdue-followups-card";
import { PendingMoMsCard } from "@/features/dashboard/components/pending-moms-card";

export default function FollowUpsPage() {
  return (
    <PageTransition className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 lg:px-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-[-0.025em] text-fg-primary">
          Follow-ups &amp; Minutes
        </h1>
        <p className="mt-1 text-sm text-fg-secondary">
          Review AI-generated meeting minutes and close overdue action items before they slip.
        </p>
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <OverdueFollowUpsCard />
        <PendingMoMsCard />
      </div>
    </PageTransition>
  );
}
