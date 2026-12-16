"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Clock, Sparkles } from "lucide-react";
import { PageTransition } from "@/components/motion/primitives";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import { BookingDetailSheet } from "@/features/bookings/components/booking-detail-sheet";

export interface FollowUpItemDTO {
  id: string;
  bookingId: string;
  title: string;
  ownerName: string;
  dueDate: string | null;
  completed: boolean;
  completedAt: string | null;
  meetingLabel: string;
  contactName: string;
  contactCompany: string | null;
  hostName: string;
  meetingDateIso: string;
  momApproved: boolean;
  momEmailed: boolean;
}

export function FollowUpsBoard({
  initialItems,
  viewerTimezone,
}: {
  initialItems: FollowUpItemDTO[];
  viewerTimezone: string;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [todayIso, setTodayIso] = React.useState("");
  React.useEffect(() => {
    setTodayIso(new Date().toISOString().slice(0, 10));
  }, []);
  const [items, setItems] = React.useState(initialItems);
  const [filter, setFilter] = React.useState<"open" | "completed" | "all">(
    "open",
  );
  const [selectedBookingId, setSelectedBookingId] = React.useState<
    string | null
  >(null);

  const visible = items.filter((it) => {
    if (filter === "open") return !it.completed;
    if (filter === "completed") return it.completed;
    return true;
  });

  const handleToggle = async (item: FollowUpItemDTO, completed: boolean) => {
    const res = await fetch(
      `/api/bookings/${encodeURIComponent(item.bookingId)}/action-items/${encodeURIComponent(item.id)}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ completed }),
      },
    );
    if (!res.ok) {
      toast({ tone: "danger", title: "Could not update action item" });
      return;
    }
    setItems((prev) =>
      prev.map((row) => (row.id === item.id ? { ...row, completed } : row)),
    );
    toast({
      tone: "success",
      title: completed ? "Action item completed" : "Action item reopened",
    });
  };

  return (
    <PageTransition className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[26px] leading-[1.25] font-semibold tracking-[-0.025em] text-fg-primary">
            Follow-ups &amp; Minutes
          </h1>
          <p className="mt-1 text-sm text-fg-secondary">
            Track AI-extracted action items from meeting minutes and jump into
            any booking&apos;s transcript &amp; MoM.
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          {(["open", "completed", "all"] as const).map((tab) => (
            <Button
              key={tab}
              size="sm"
              variant={filter === tab ? "primary" : "secondary"}
              onClick={() => setFilter(tab)}
            >
              {tab === "open"
                ? `Open (${items.filter((i) => !i.completed).length})`
                : tab === "completed"
                  ? `Done (${items.filter((i) => i.completed).length})`
                  : `All (${items.length})`}
            </Button>
          ))}
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Sparkles className="h-4 w-4 text-accent" />
            Meeting Action Items
          </CardTitle>
        </CardHeader>
        <CardContent>
          {visible.length === 0 ? (
            <div className="rounded-control border border-dashed border-border-default p-8 text-center">
              <CheckCircle2 className="mx-auto h-7 w-7 text-fg-tertiary" />
              <p className="mt-2 text-sm font-medium text-fg-primary">
                No {filter === "all" ? "" : `${filter} `}action items yet
              </p>
              <p className="mt-1 text-xs text-fg-secondary">
                Open any booking on the Calendar or Meetings page and generate
                AI Minutes of Meeting to populate action items automatically.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-border-subtle">
              {visible.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-3">
                    <input
                      type="checkbox"
                      checked={item.completed}
                      onChange={(e) => handleToggle(item, e.target.checked)}
                      className="mt-1 h-4 w-4 rounded accent-accent"
                    />
                    <div className="min-w-0">
                      <div
                        className={cn(
                          "text-sm font-medium",
                          item.completed
                            ? "text-fg-tertiary line-through"
                            : "text-fg-primary",
                        )}
                      >
                        {item.title}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-fg-secondary">
                        <span>Owner: {item.ownerName}</span>
                        <span>·</span>
                        <span>
                          {item.contactName}
                          {item.contactCompany
                            ? ` (${item.contactCompany})`
                            : ""}
                        </span>
                        <span>·</span>
                        <span className="font-mono text-[11px] text-fg-tertiary">
                          {item.meetingLabel}
                        </span>
                      </div>
                    </div>
                  </label>

                  <div className="flex items-center gap-2">
                    {item.dueDate && (
                      <Badge
                        variant={
                          !item.completed && item.dueDate < todayIso
                            ? "danger"
                            : "neutral"
                        }
                        className="font-mono text-[11px]"
                      >
                        <Clock className="mr-1 h-3 w-3" />
                        {item.dueDate}
                      </Badge>
                    )}
                    {item.momApproved && (
                      <Badge variant="success" className="text-[11px]">
                        MoM Approved
                      </Badge>
                    )}
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setSelectedBookingId(item.bookingId)}
                    >
                      Open Notes
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <BookingDetailSheet
        bookingId={selectedBookingId}
        viewerTimezone={viewerTimezone}
        initialTab="notes"
        onClose={() => setSelectedBookingId(null)}
        onMutated={() => router.refresh()}
      />
    </PageTransition>
  );
}
