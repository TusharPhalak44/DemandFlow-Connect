"use client";

import * as React from "react";
import { Check, FileText, Sparkles } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge, CampaignBadge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { PENDING_MOMS, getMemberById, type DemoMoM } from "@/lib/demo-data";

export function PendingMoMsCard({ initialMoms = PENDING_MOMS }: { initialMoms?: DemoMoM[] }) {
  const { toast } = useToast();
  const [approvedIds, setApprovedIds] = React.useState<Set<string>>(() => new Set());

  const pendingCount = initialMoms.filter((m) => !approvedIds.has(m.id)).length;

  const handleApprove = (mom: DemoMoM) => {
    setApprovedIds((prev) => {
      const next = new Set(prev);
      next.add(mom.id);
      return next;
    });
    toast({
      tone: "success",
      title: `MoM approved & sent · ${mom.prospectCompany}`,
      description: `Formatted minutes and PDF emailed to attendees (${mom.actionItemsCount} follow-up tasks synced).`,
    });
  };

  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="pb-3">
        <div>
          <div className="flex items-center gap-2">
            <CardTitle>MoMs awaiting approval</CardTitle>
            <Badge variant={pendingCount > 0 ? "warning" : "success"}>
              {pendingCount} pending
            </Badge>
          </div>
          <CardDescription>AI-drafted minutes linked to transcript moments</CardDescription>
        </div>
        <span className="inline-flex items-center gap-1 rounded-pill bg-live-soft px-2 py-0.5 text-[11px] font-medium text-live">
          <Sparkles className="h-3 w-3" strokeWidth={1.75} />
          AI Ready
        </span>
      </CardHeader>

      <CardContent className="flex-1 space-y-2.5 pt-1">
        {initialMoms.map((mom) => {
          const host = getMemberById(mom.hostId);
          const approved = approvedIds.has(mom.id);

          return (
            <div
              key={mom.id}
              data-campaign={mom.colorId}
              className="camp-border-l rounded-control border border-border-subtle bg-muted/40 p-3.5 transition-colors hover:border-border-default"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate text-sm font-medium text-fg-primary">
                      {mom.meetingTitle}
                    </span>
                    <CampaignBadge code={mom.campaignCode} colorId={mom.colorId} />
                  </div>
                  <div className="mt-1 flex items-center gap-2 text-xs text-fg-tertiary">
                    <span>{mom.prospectCompany}</span>
                    <span>·</span>
                    <span className="font-mono tabular-nums">{mom.recordedAt}</span>
                  </div>
                </div>

                {approved ? (
                  <Badge variant="success" className="gap-1">
                    <Check className="h-3 w-3" strokeWidth={2} />
                    Sent
                  </Badge>
                ) : (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => handleApprove(mom)}
                    className="h-8 text-xs"
                  >
                    Approve &amp; send
                  </Button>
                )}
              </div>

              <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-fg-secondary">
                {mom.summary}
              </p>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-2.5 text-[11px] text-fg-tertiary">
                <div className="flex items-center gap-3 font-mono tabular-nums">
                  <span>{mom.decisionsCount} decisions</span>
                  <span>{mom.actionItemsCount} actions</span>
                  <span className="inline-flex items-center gap-1 text-fg-secondary">
                    <FileText className="h-3 w-3" strokeWidth={1.5} />
                    {mom.transcriptMoments} clips
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Avatar name={host.name} colorId={host.avatarColor} size="xs" />
                  <span>{host.name}</span>
                </div>
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
