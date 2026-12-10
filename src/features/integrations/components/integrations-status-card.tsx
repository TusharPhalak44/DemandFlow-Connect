"use client";

import * as React from "react";
import { AlertCircle, CheckCircle2, Clock3, Plug } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { IntegrationStatusItem } from "@/features/integrations/server/status";

export function IntegrationsStatusCard({
  items,
}: {
  items: IntegrationStatusItem[];
}) {
  const liveCount = items.filter((i) => i.status === "live").length;
  const pendingCount = items.filter((i) => i.status === "pending").length;

  return (
    <Card>
      <CardHeader className="flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="flex items-center gap-2">
              <Plug className="h-4 w-4 text-accent" strokeWidth={1.75} />
              Integrations Status
            </CardTitle>
            <Badge variant="success">{liveCount} live</Badge>
            {pendingCount > 0 && (
              <Badge variant="warning">{pendingCount} pending setup</Badge>
            )}
          </div>
          <CardDescription>
            Runtime health across connected providers — parked services degrade gracefully without breaking core workflows.
          </CardDescription>
        </div>
      </CardHeader>

      <CardContent>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {items.map((item) => {
            const badgeVariant =
              item.status === "live"
                ? "success"
                : item.status === "pending"
                  ? "warning"
                  : "neutral";
            const Icon =
              item.status === "live"
                ? CheckCircle2
                : item.status === "pending"
                  ? Clock3
                  : AlertCircle;

            return (
              <div
                key={item.id}
                className="surface-neu-inset flex flex-col justify-between gap-2 rounded-control border border-border-subtle p-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-semibold text-fg-primary">
                        {item.name}
                      </span>
                      <span className="font-mono text-[10px] text-fg-tertiary">
                        · {item.category}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-fg-secondary">
                      {item.detail}
                    </p>
                  </div>
                  <Badge variant={badgeVariant} className="shrink-0 gap-1 text-[10px]">
                    <Icon className="h-3 w-3" strokeWidth={1.75} />
                    {item.statusLabel}
                  </Badge>
                </div>

                {item.status !== "live" && (
                  <p className="border-t border-border-subtle pt-2 text-[11px] text-fg-tertiary">
                    {item.degradationNote}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
