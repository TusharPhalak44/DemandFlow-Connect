"use client";

import * as React from "react";
import { Check, Mail, Sparkles } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { OVERDUE_FOLLOWUPS, getMemberById, type DemoFollowUp } from "@/lib/demo-data";
import { cn } from "@/lib/utils";

export function OverdueFollowUpsCard({
  items = OVERDUE_FOLLOWUPS,
}: {
  items?: DemoFollowUp[];
}) {
  const { toast } = useToast();
  const [completedIds, setCompletedIds] = React.useState<Set<string>>(() => new Set());

  const openCount = items.filter((i) => !completedIds.has(i.id)).length;

  const toggleDone = (item: DemoFollowUp) => {
    setCompletedIds((prev) => {
      const next = new Set(prev);
      if (next.has(item.id)) {
        next.delete(item.id);
      } else {
        next.add(item.id);
        toast({
          tone: "success",
          title: "Follow-up marked complete",
          description: `${item.prospectName} (${item.company}) updated in campaign log.`,
        });
      }
      return next;
    });
  };

  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="pb-3">
        <div>
          <div className="flex items-center gap-2">
            <CardTitle>Overdue follow-ups</CardTitle>
            <Badge variant={openCount > 0 ? "danger" : "success"}>
              {openCount} overdue
            </Badge>
          </div>
          <CardDescription>Action items from completed meetings past due date</CardDescription>
        </div>
      </CardHeader>

      <CardContent className="flex-1 space-y-2 pt-1">
        {items.map((item) => {
          const owner = getMemberById(item.ownerId);
          const done = completedIds.has(item.id);

          return (
            <div
              key={item.id}
              className={cn(
                "group flex items-start justify-between gap-3 rounded-control border border-border-subtle bg-muted/40 p-3 transition-colors hover:border-border-default",
                done && "opacity-55",
              )}
            >
              <div className="flex min-w-0 items-start gap-2.5">
                <button
                  type="button"
                  aria-label={`Mark "${item.task}" complete`}
                  onClick={() => toggleDone(item)}
                  className={cn(
                    "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-[5px] border transition-colors cursor-pointer",
                    done
                      ? "border-success bg-success text-canvas"
                      : "border-border-strong bg-surface hover:border-accent",
                  )}
                >
                  {done && <Check className="h-3 w-3" strokeWidth={2.5} />}
                </button>

                <div className="min-w-0">
                  <p
                    className={cn(
                      "text-sm font-medium text-fg-primary",
                      done && "line-through text-fg-tertiary",
                    )}
                  >
                    {item.task}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-fg-tertiary">
                    <span
                      data-campaign={item.colorId}
                      className="inline-flex items-center gap-1 font-mono text-[11px] text-fg-secondary tabular-nums"
                    >
                      <span className="camp-dot h-1.5 w-1.5 rounded-full" />
                      {item.campaignCode}
                    </span>
                    <span>·</span>
                    <span className="truncate">
                      {item.prospectName} ({item.company})
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 flex-col items-end gap-2">
                <div className="flex items-center gap-1.5">
                  <Badge variant={done ? "success" : "danger"} className="font-mono text-[10px]">
                    {done ? "Done" : item.dueLabel}
                  </Badge>
                  <Avatar name={owner.name} colorId={owner.avatarColor} size="xs" />
                </div>

                {!done && item.aiDraftReady && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7 gap-1 px-2 text-[11px] text-accent hover:text-accent"
                    onClick={() =>
                      toast({
                        tone: "live",
                        title: `AI follow-up draft ready for ${item.prospectName}`,
                        description:
                          "Includes meeting recap, promised document links, and one-click next-slot link.",
                        actions: [
                          {
                            label: "Send via Resend",
                            variant: "primary",
                            onClick: () => toggleDone(item),
                          },
                        ],
                      })
                    }
                  >
                    <Sparkles className="h-3 w-3" strokeWidth={1.75} />
                    <span>AI draft</span>
                    <Mail className="h-3 w-3" strokeWidth={1.5} />
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
