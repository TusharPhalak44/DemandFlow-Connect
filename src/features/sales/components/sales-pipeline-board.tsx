"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Briefcase,
  CalendarClock,
  CheckCircle2,
  Clock,
  ExternalLink,
  Plus,
  Search,
  TrendingUp,
} from "lucide-react";
import { PageTransition } from "@/components/motion/primitives";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { KpiCard } from "@/components/ui/kpi-card";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import type { CampaignColorId } from "@/lib/tokens";
import { BookingDetailSheet } from "@/features/bookings/components/booking-detail-sheet";

export type DealStageKey =
  | "LEAD"
  | "QUALIFIED"
  | "MEETING_BOOKED"
  | "PROPOSAL"
  | "CLOSED_WON"
  | "CLOSED_LOST";

const STAGE_META: Array<{
  key: DealStageKey;
  label: string;
  tone: "neutral" | "accent" | "live" | "warning" | "success" | "danger";
}> = [
  { key: "LEAD", label: "Lead", tone: "neutral" },
  { key: "QUALIFIED", label: "Qualified", tone: "accent" },
  { key: "MEETING_BOOKED", label: "Meeting Booked", tone: "live" },
  { key: "PROPOSAL", label: "Proposal", tone: "warning" },
  { key: "CLOSED_WON", label: "Closed Won", tone: "success" },
  { key: "CLOSED_LOST", label: "Closed Lost", tone: "danger" },
];

export interface PipelineDealDTO {
  id: string;
  title: string;
  stage: DealStageKey;
  valueUsd: number;
  nextStepTitle: string | null;
  nextStepDueAt: string | null;
  notes: string | null;
  updatedAt: string;
  contact: { id: string; name: string; email: string; company: string | null };
  client: { id: string; code: string; name: string } | null;
  owner: { id: string; name: string; avatarColor: number };
  booking: {
    id: string;
    startAt: string;
    status: string;
    campaignCode: string | null;
    colorId: number;
  } | null;
}

export interface SalesPipelineBoardProps {
  initialDeals: PipelineDealDTO[];
  contacts: Array<{
    id: string;
    name: string;
    email: string;
    company: string | null;
    clientId: string | null;
  }>;
  clients: Array<{ id: string; code: string; name: string }>;
  owners: Array<{
    id: string;
    name: string;
    email: string;
    avatarColor: number;
    role: string;
  }>;
  recentBookings: Array<{ id: string; label: string; contactId: string }>;
  viewerTimezone: string;
  currentUserId: string;
}

function formatUsd(amount: number): string {
  return `$${amount.toLocaleString("en-US")}`;
}

export function SalesPipelineBoard({
  initialDeals,
  contacts,
  clients,
  owners,
  recentBookings,
  viewerTimezone,
  currentUserId,
}: SalesPipelineBoardProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [deals, setDeals] = React.useState<PipelineDealDTO[]>(initialDeals);
  const [search, setSearch] = React.useState("");
  const [ownerFilter, setOwnerFilter] = React.useState("all");
  const [clientFilter, setClientFilter] = React.useState("all");
  const [selectedBookingId, setSelectedBookingId] = React.useState<string | null>(
    null,
  );
  const [busyDealId, setBusyDealId] = React.useState<string | null>(null);

  // New deal dialog state
  const [createOpen, setCreateOpen] = React.useState(false);
  const [creating, setCreating] = React.useState(false);
  const [newTitle, setNewTitle] = React.useState("");
  const [newContactId, setNewContactId] = React.useState(contacts[0]?.id ?? "");
  const [newOwnerId, setNewOwnerId] = React.useState(currentUserId);
  const [newStage, setNewStage] = React.useState<DealStageKey>("QUALIFIED");
  const [newValue, setNewValue] = React.useState("25000");
  const [newBookingId, setNewBookingId] = React.useState("");
  const [newNextStep, setNewNextStep] = React.useState("");
  const [newNextStepDue, setNewNextStepDue] = React.useState("");

  const todayIso = new Date().toISOString().slice(0, 10);

  const filtered = deals.filter((deal) => {
    if (ownerFilter !== "all" && deal.owner.id !== ownerFilter) return false;
    if (clientFilter !== "all" && deal.client?.id !== clientFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const hay = `${deal.title} ${deal.contact.name} ${deal.contact.company ?? ""} ${deal.client?.code ?? ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const openDeals = filtered.filter(
    (d) => d.stage !== "CLOSED_WON" && d.stage !== "CLOSED_LOST",
  );
  const openPipelineUsd = openDeals.reduce((sum, d) => sum + d.valueUsd, 0);
  const wonDeals = filtered.filter((d) => d.stage === "CLOSED_WON");
  const wonUsd = wonDeals.reduce((sum, d) => sum + d.valueUsd, 0);
  const overdueReminders = openDeals.filter(
    (d) => d.nextStepDueAt && d.nextStepDueAt < todayIso,
  ).length;

  const handleStageChange = async (dealId: string, nextStage: DealStageKey) => {
    setBusyDealId(dealId);
    try {
      const res = await fetch(`/api/sales/deals/${encodeURIComponent(dealId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stage: nextStage }),
      });
      if (!res.ok) {
        toast({ tone: "danger", title: "Could not move deal stage" });
        return;
      }
      setDeals((prev) =>
        prev.map((d) => (d.id === dealId ? { ...d, stage: nextStage } : d)),
      );
      toast({
        tone: "success",
        title: "Pipeline stage updated",
        description: `Moved to ${STAGE_META.find((s) => s.key === nextStage)?.label ?? nextStage}.`,
      });
    } finally {
      setBusyDealId(null);
    }
  };

  const handleCreateDeal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newContactId) return;
    setCreating(true);
    try {
      const res = await fetch("/api/sales/deals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newTitle.trim(),
          contactId: newContactId,
          ownerUserId: newOwnerId || currentUserId,
          stage: newStage,
          valueUsd: Number(newValue) || 0,
          bookingId: newBookingId || null,
          nextStepTitle: newNextStep.trim() || null,
          nextStepDueAt: newNextStepDue || null,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast({
          tone: "danger",
          title: "Could not create deal",
          description: data.error,
        });
        return;
      }
      setCreateOpen(false);
      setNewTitle("");
      setNewNextStep("");
      setNewNextStepDue("");
      setNewBookingId("");
      toast({ tone: "success", title: "Deal added to pipeline" });

      const refreshRes = await fetch("/api/sales/deals");
      if (refreshRes.ok) {
        const refreshed = (await refreshRes.json()) as {
          deals: PipelineDealDTO[];
        };
        setDeals(refreshed.deals);
      } else {
        router.refresh();
      }
    } finally {
      setCreating(false);
    }
  };

  return (
    <PageTransition className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[26px] leading-[1.25] font-semibold tracking-[-0.025em] text-fg-primary">
            Sales Portal &amp; Pipeline
          </h1>
          <p className="mt-1 text-sm text-fg-secondary">
            Track opportunities linked to DemandFlow Connect meetings, MoMs,
            lead owners, and next-step reminders.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {contacts.length === 0 && (
            <Button asChild size="sm" variant="secondary">
              <Link href="/clients">Add a contact first</Link>
            </Button>
          )}
          <Dialog open={createOpen} onOpenChange={setCreateOpen}>
            <DialogTrigger asChild>
              <Button
                size="sm"
                variant="primary"
                disabled={contacts.length === 0}
                title={
                  contacts.length === 0
                    ? "Create a contact (or book a meeting) before adding a pipeline deal"
                    : undefined
                }
              >
                <Plus className="h-3.5 w-3.5" />
                New Deal
              </Button>
            </DialogTrigger>
          <DialogContent
            title="Create Pipeline Deal"
            description="Link an opportunity to a contact, booking, lead owner, and next-step reminder."
          >
            <form onSubmit={handleCreateDeal} className="mt-3 space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-medium text-fg-secondary">
                  Deal Title *
                </label>
                <Input
                  required
                  placeholder="Acme Cloud — 25-seat Enterprise Pilot"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-medium text-fg-secondary">
                    Contact *
                  </label>
                  <select
                    required
                    value={newContactId}
                    onChange={(e) => setNewContactId(e.target.value)}
                    className="surface-neu-inset h-9 w-full rounded-control border border-border-subtle px-2.5 text-xs text-fg-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
                  >
                    {contacts.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                        {c.company ? ` (${c.company})` : ""}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block font-medium text-fg-secondary">
                    Lead Owner
                  </label>
                  <select
                    value={newOwnerId}
                    onChange={(e) => setNewOwnerId(e.target.value)}
                    className="surface-neu-inset h-9 w-full rounded-control border border-border-subtle px-2.5 text-xs text-fg-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
                  >
                    {owners.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-medium text-fg-secondary">
                    Stage
                  </label>
                  <select
                    value={newStage}
                    onChange={(e) =>
                      setNewStage(e.target.value as DealStageKey)
                    }
                    className="surface-neu-inset h-9 w-full rounded-control border border-border-subtle px-2.5 text-xs text-fg-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
                  >
                    {STAGE_META.map((s) => (
                      <option key={s.key} value={s.key}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block font-medium text-fg-secondary">
                    Value (USD)
                  </label>
                  <Input
                    type="number"
                    min={0}
                    value={newValue}
                    onChange={(e) => setNewValue(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block font-medium text-fg-secondary">
                  Linked Booking (optional)
                </label>
                <select
                  value={newBookingId}
                  onChange={(e) => setNewBookingId(e.target.value)}
                  className="h-9 w-full rounded-control border border-border-default bg-surface px-2.5 text-xs text-fg-primary"
                >
                  <option value="">No linked booking</option>
                  {recentBookings.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-medium text-fg-secondary">
                    Next-Step Reminder
                  </label>
                  <Input
                    placeholder="Send pilot proposal"
                    value={newNextStep}
                    onChange={(e) => setNewNextStep(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-fg-secondary">
                    Reminder Due Date
                  </label>
                  <Input
                    type="date"
                    value={newNextStepDue}
                    onChange={(e) => setNewNextStepDue(e.target.value)}
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setCreateOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" size="sm" variant="primary" disabled={creating}>
                  {creating ? "Creating…" : "Create Deal"}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
        </div>
      </div>

      {contacts.length === 0 && deals.length === 0 && (
        <Card>
          <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4 text-xs">
            <div>
              <div className="font-semibold text-fg-primary">No contacts or pipeline deals yet</div>
              <p className="mt-0.5 text-fg-secondary">
                Contacts are added automatically when meetings are booked, or you can create one under a client workspace first.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button asChild size="sm" variant="secondary">
                <Link href="/clients">Open Clients</Link>
              </Button>
              <Button asChild size="sm" variant="primary">
                <Link href="/settings/meeting-types">Share Booking Link</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Open Pipeline"
          value={formatUsd(openPipelineUsd)}
          delta={`${openDeals.length} active`}
          deltaTone={openDeals.length > 0 ? "positive" : "neutral"}
          accentTone="accent"
          icon={<TrendingUp className="h-4 w-4" strokeWidth={1.5} />}
        />
        <KpiCard
          label="Closed Won"
          value={formatUsd(wonUsd)}
          delta={`${wonDeals.length} won`}
          deltaTone={wonDeals.length > 0 ? "positive" : "neutral"}
          accentTone="success"
          icon={<CheckCircle2 className="h-4 w-4" strokeWidth={1.5} />}
        />
        <KpiCard
          label="Total Deals"
          value={String(filtered.length)}
          delta="Linked to bookings"
          deltaTone="neutral"
          accentTone="live"
          icon={<Briefcase className="h-4 w-4" strokeWidth={1.5} />}
        />
        <KpiCard
          label="Overdue Next Steps"
          value={String(overdueReminders)}
          delta={overdueReminders > 0 ? "Needs follow-up" : "All on track"}
          deltaTone={overdueReminders > 0 ? "negative" : "neutral"}
          accentTone={overdueReminders > 0 ? "warning" : "success"}
          icon={<Clock className="h-4 w-4" strokeWidth={1.5} />}
        />
      </div>

      {/* Filter Bar */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-fg-tertiary" />
          <Input
            placeholder="Search deals, contacts, companies…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-9 pl-8 text-xs"
          />
        </div>
        <select
          aria-label="Filter by lead owner"
          value={ownerFilter}
          onChange={(e) => setOwnerFilter(e.target.value)}
          className="surface-neu-inset h-9 w-full rounded-control border border-border-subtle px-3 text-xs text-fg-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
        >
          <option value="all">All lead owners</option>
          {owners.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by client"
          value={clientFilter}
          onChange={(e) => setClientFilter(e.target.value)}
          className="surface-neu-inset h-9 w-full rounded-control border border-border-subtle px-3 text-xs text-fg-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
        >
          <option value="all">All clients</option>
          {clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.code} · {c.name}
            </option>
          ))}
        </select>
      </div>

      {/* Pipeline Kanban Columns */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
        {STAGE_META.map((stage) => {
          const stageDeals = filtered.filter((d) => d.stage === stage.key);
          const stageSum = stageDeals.reduce((acc, d) => acc + d.valueUsd, 0);

          return (
            <Card key={stage.key} className="flex flex-col">
              <div className="flex items-center justify-between border-b border-border-subtle px-4 py-3">
                <div className="flex items-center gap-2">
                  <Badge variant={stage.tone}>{stage.label}</Badge>
                  <span className="font-mono text-xs text-fg-tertiary">
                    {stageDeals.length}
                  </span>
                </div>
                <span className="font-mono text-xs font-semibold text-fg-secondary">
                  {formatUsd(stageSum)}
                </span>
              </div>

              <CardContent className="flex-1 space-y-3 p-3">
                {stageDeals.length === 0 ? (
                  <p className="rounded-control border border-dashed border-border-subtle py-6 text-center text-xs text-fg-tertiary">
                    No deals in {stage.label}
                  </p>
                ) : (
                  stageDeals.map((deal) => {
                    const isOverdue = Boolean(
                      deal.nextStepDueAt &&
                        deal.nextStepDueAt < todayIso &&
                        deal.stage !== "CLOSED_WON" &&
                        deal.stage !== "CLOSED_LOST",
                    );

                    return (
                      <div
                        key={deal.id}
                        className="surface-neu-inset space-y-2.5 rounded-control border border-border-subtle/70 p-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="truncate text-sm font-semibold text-fg-primary">
                              {deal.title}
                            </div>
                            <Link
                              href={`/sales/contacts/${deal.contact.id}`}
                              className="mt-0.5 inline-flex items-center gap-1 text-xs text-accent hover:underline"
                            >
                              {deal.contact.name}
                              {deal.contact.company
                                ? ` · ${deal.contact.company}`
                                : ""}
                              <ExternalLink className="h-3 w-3" />
                            </Link>
                          </div>
                          <span className="shrink-0 font-mono text-xs font-semibold text-fg-primary">
                            {formatUsd(deal.valueUsd)}
                          </span>
                        </div>

                        {deal.nextStepTitle && (
                          <div
                            className={cn(
                              "flex items-start justify-between gap-2 rounded-control border px-2.5 py-1.5 text-[11px]",
                              isOverdue
                                ? "border-warning/40 bg-warning-soft/30 text-warning"
                                : "border-border-subtle bg-surface text-fg-secondary",
                            )}
                          >
                            <span className="min-w-0 flex-1">
                              Next: {deal.nextStepTitle}
                            </span>
                            {deal.nextStepDueAt && (
                              <span className="shrink-0 font-mono text-[10px]">
                                {deal.nextStepDueAt}
                              </span>
                            )}
                          </div>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <div className="flex items-center gap-1.5">
                            <Avatar
                              name={deal.owner.name}
                              colorId={
                                ((((deal.owner.avatarColor - 1) % 12) + 1) as CampaignColorId)
                              }
                              size="xs"
                            />
                            <span className="text-[11px] text-fg-tertiary">
                              {deal.owner.name}
                            </span>
                          </div>

                          {deal.booking && (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-6 px-2 text-[11px]"
                              onClick={() =>
                                setSelectedBookingId(deal.booking!.id)
                              }
                            >
                              <CalendarClock className="h-3 w-3" />
                              {deal.booking.campaignCode ?? "Meeting"}
                            </Button>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-2 border-t border-border-subtle pt-2">
                          <label className="text-[10px] uppercase tracking-wider text-fg-tertiary">
                            Stage
                          </label>
                          <select
                            aria-label={`Move ${deal.title} stage`}
                            disabled={busyDealId === deal.id}
                            value={deal.stage}
                            onChange={(e) =>
                              handleStageChange(
                                deal.id,
                                e.target.value as DealStageKey,
                              )
                            }
                            className="surface-neu-button h-7 max-w-[160px] rounded-control border border-border-subtle px-2 text-[11px] text-fg-primary focus:border-accent focus:outline-none"
                          >
                            {STAGE_META.map((opt) => (
                              <option key={opt.key} value={opt.key}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    );
                  })
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      <BookingDetailSheet
        bookingId={selectedBookingId}
        viewerTimezone={viewerTimezone}
        onClose={() => setSelectedBookingId(null)}
        onMutated={() => router.refresh()}
      />
    </PageTransition>
  );
}
