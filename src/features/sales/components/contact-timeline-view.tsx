"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatInTimeZone } from "date-fns-tz";
import {
  Briefcase,
  Building2,
  CalendarClock,
  Check,
  CheckSquare,
  Mail,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { PageTransition } from "@/components/motion/primitives";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { BookingDetailSheet } from "@/features/bookings/components/booking-detail-sheet";
import type { TimelineEventItem } from "../server/sales-service";

export interface ContactTimelineViewProps {
  contact: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
    company: string | null;
    title: string | null;
    client: { id: string; code: string; name: string } | null;
    leadOwnerId: string | null;
    leadOwnerName: string | null;
    nextStepTitle: string | null;
    nextStepDueAt: string | null;
  };
  companyContacts: Array<{
    id: string;
    name: string;
    email: string;
    title: string | null;
  }>;
  deals: Array<{
    id: string;
    title: string;
    stage: string;
    valueUsd: number;
    bookingId: string | null;
    nextStepTitle: string | null;
    nextStepDueAt: string | null;
    ownerName: string;
  }>;
  owners: Array<{ id: string; name: string; email: string }>;
  timeline: TimelineEventItem[];
  viewerTimezone: string;
}

const KIND_BADGE: Record<
  TimelineEventItem["kind"],
  { label: string; variant: "accent" | "live" | "success" | "warning" | "neutral" }
> = {
  booking: { label: "Booking", variant: "live" },
  mom: { label: "AI MoM", variant: "accent" },
  action_item: { label: "Action Item", variant: "warning" },
  email: { label: "Email", variant: "success" },
  deal: { label: "Pipeline", variant: "neutral" },
};

export function ContactTimelineView({
  contact,
  companyContacts,
  deals,
  owners,
  timeline,
  viewerTimezone,
}: ContactTimelineViewProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [filter, setFilter] = React.useState<"all" | TimelineEventItem["kind"]>(
    "all",
  );
  const [leadOwnerId, setLeadOwnerId] = React.useState(
    contact.leadOwnerId ?? "",
  );
  const [nextStepTitle, setNextStepTitle] = React.useState(
    contact.nextStepTitle ?? "",
  );
  const [nextStepDueAt, setNextStepDueAt] = React.useState(
    contact.nextStepDueAt ?? "",
  );
  const [saving, setSaving] = React.useState(false);
  const [sheetBookingId, setSheetBookingId] = React.useState<string | null>(
    null,
  );
  const [sheetTab, setSheetTab] = React.useState<"details" | "notes">("details");

  const visibleTimeline = timeline.filter(
    (ev) => filter === "all" || ev.kind === filter,
  );

  const handleSaveReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(
        `/api/sales/contacts/${encodeURIComponent(contact.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            leadOwnerId: leadOwnerId || null,
            nextStepTitle: nextStepTitle.trim() || null,
            nextStepDueAt: nextStepDueAt || null,
          }),
        },
      );
      if (!res.ok) {
        toast({ tone: "danger", title: "Could not save lead owner & reminder" });
        return;
      }
      toast({
        tone: "success",
        title: "Lead owner & next-step reminder updated",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <PageTransition className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 lg:px-8">
      <div>
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-fg-secondary">
          <Link href="/sales" className="font-medium transition-colors hover:text-accent">
            Sales Portal
          </Link>
          <span aria-hidden="true">/</span>
          <span className="font-medium text-fg-primary">{contact.name}</span>
        </nav>
        <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-[26px] leading-[1.25] font-semibold tracking-[-0.025em] text-fg-primary">
              {contact.name}
            </h1>
            <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-fg-secondary">
              {contact.company && (
                <span className="inline-flex items-center gap-1">
                  <Building2 className="h-3.5 w-3.5 text-fg-tertiary" />
                  {contact.company}
                </span>
              )}
              <span>·</span>
              <span>{contact.email}</span>
              {contact.client && (
                <>
                  <span>·</span>
                  <Badge variant="code">
                    {contact.client.code} {contact.client.name}
                  </Badge>
                </>
              )}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left column: Lead owner, Next-Step Reminder, Deals & Company Contacts */}
        <div className="space-y-4 lg:col-span-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-sm">
                <UserCheck className="h-4 w-4 text-accent" />
                Lead Owner &amp; Next-Step Reminder
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveReminder} className="space-y-3 text-xs">
                <div>
                  <label className="mb-1 block font-medium text-fg-secondary">
                    Lead Owner
                  </label>
                  <select
                    value={leadOwnerId}
                    onChange={(e) => setLeadOwnerId(e.target.value)}
                    className="surface-neu-inset h-9 w-full rounded-control border border-border-subtle px-2.5 text-xs text-fg-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
                  >
                    <option value="">Unassigned</option>
                    {owners.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block font-medium text-fg-secondary">
                    Next Step
                  </label>
                  <Input
                    placeholder="Send updated pricing & InfoSec brief"
                    value={nextStepTitle}
                    onChange={(e) => setNextStepTitle(e.target.value)}
                  />
                </div>

                <div>
                  <label className="mb-1 block font-medium text-fg-secondary">
                    Due Date
                  </label>
                  <Input
                    type="date"
                    value={nextStepDueAt}
                    onChange={(e) => setNextStepDueAt(e.target.value)}
                  />
                </div>

                <Button
                  type="submit"
                  size="sm"
                  variant="primary"
                  disabled={saving}
                  className="w-full"
                >
                  <Check className="h-3.5 w-3.5" />
                  {saving ? "Saving…" : "Save Lead Owner & Reminder"}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-sm">
                <Briefcase className="h-4 w-4 text-accent" />
                Linked Deals ({deals.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5 text-xs">
              {deals.length === 0 ? (
                <p className="text-fg-tertiary">No deals linked yet.</p>
              ) : (
                deals.map((d) => (
                  <div
                    key={d.id}
                    className="rounded-control border border-border-subtle bg-subtle/30 p-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-fg-primary">
                        {d.title}
                      </span>
                      <span className="font-mono font-semibold text-fg-primary">
                        ${d.valueUsd.toLocaleString("en-US")}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[11px] text-fg-tertiary">
                      <Badge variant="accent" className="text-[10px]">
                        {d.stage}
                      </Badge>
                      <span>{d.ownerName}</span>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {companyContacts.length > 1 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">
                  Company Stakeholders ({companyContacts.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                {companyContacts.map((c) => (
                  <Link
                    key={c.id}
                    href={`/sales/contacts/${c.id}`}
                    className="block rounded-control border border-border-subtle bg-subtle/20 px-2.5 py-2 hover:border-border-strong"
                  >
                    <div className="font-medium text-fg-primary">{c.name}</div>
                    <div className="text-[11px] text-fg-tertiary">
                      {c.title ? `${c.title} · ` : ""}
                      {c.email}
                    </div>
                  </Link>
                ))}
              </CardContent>
            </Card>
          )}
        </div>

        {/* Right column: Unified Chronological Timeline */}
        <div className="lg:col-span-8">
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-base">
                  Unified Account Timeline ({visibleTimeline.length})
                </CardTitle>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { key: "all", label: "All" },
                      { key: "booking", label: "Bookings" },
                      { key: "mom", label: "MoM" },
                      { key: "action_item", label: "Action Items" },
                      { key: "email", label: "Emails" },
                      { key: "deal", label: "Deals" },
                    ] as const
                  ).map((pill) => (
                    <Button
                      key={pill.key}
                      size="sm"
                      variant={filter === pill.key ? "primary" : "secondary"}
                      className="h-7 px-2.5 text-xs"
                      onClick={() => setFilter(pill.key)}
                    >
                      {pill.label}
                    </Button>
                  ))}
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {visibleTimeline.length === 0 ? (
                <p className="py-8 text-center text-xs text-fg-tertiary">
                  No timeline activity matching this filter yet.
                </p>
              ) : (
                <div className="space-y-3">
                  {visibleTimeline.map((ev) => {
                    const meta = KIND_BADGE[ev.kind];
                    return (
                      <div
                        key={ev.id}
                        className="flex flex-wrap items-start justify-between gap-3 rounded-control border border-border-subtle bg-subtle/25 p-3.5"
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge variant={meta.variant} className="text-[10px]">
                              {ev.kind === "booking" && (
                                <CalendarClock className="mr-1 h-3 w-3" />
                              )}
                              {ev.kind === "mom" && (
                                <Sparkles className="mr-1 h-3 w-3" />
                              )}
                              {ev.kind === "action_item" && (
                                <CheckSquare className="mr-1 h-3 w-3" />
                              )}
                              {ev.kind === "email" && (
                                <Mail className="mr-1 h-3 w-3" />
                              )}
                              {meta.label}
                            </Badge>
                            {ev.status && (
                              <Badge variant="neutral" className="text-[10px]">
                                {ev.status}
                              </Badge>
                            )}
                            <span className="font-mono text-[11px] text-fg-tertiary">
                              {formatInTimeZone(
                                new Date(ev.timestamp),
                                viewerTimezone,
                                "MMM d, yyyy · h:mm a",
                              )}{" "}
                              ({viewerTimezone})
                            </span>
                          </div>
                          <div className="text-sm font-medium text-fg-primary">
                            {ev.title}
                          </div>
                          {ev.subtitle && (
                            <p className="text-xs leading-relaxed text-fg-secondary">
                              {ev.subtitle}
                            </p>
                          )}
                        </div>

                        {ev.bookingId && (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              setSheetTab(ev.kind === "mom" || ev.kind === "action_item" ? "notes" : "details");
                              setSheetBookingId(ev.bookingId!);
                            }}
                          >
                            {ev.kind === "mom" || ev.kind === "action_item"
                              ? "Open Notes"
                              : "View Booking"}
                          </Button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <BookingDetailSheet
        bookingId={sheetBookingId}
        viewerTimezone={viewerTimezone}
        initialTab={sheetTab}
        onClose={() => setSheetBookingId(null)}
        onMutated={() => router.refresh()}
      />
    </PageTransition>
  );
}
