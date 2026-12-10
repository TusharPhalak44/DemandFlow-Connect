"use client";

import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarCheck2,
  Check,
  Clock,
  Globe,
  Moon,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Sun,
  Users,
  Video,
} from "lucide-react";
import { BrandMark } from "@/components/shell/brand-mark";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge, CampaignBadge } from "@/components/ui/badge";
import { Avatar, AvatarStack } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { Combobox } from "@/components/ui/combobox";
import { EmptyState } from "@/components/ui/empty-state";
import { CheckmarkDraw, EASE_OUT, PageTransition } from "@/components/motion/primitives";
import { useTheme } from "@/components/providers/theme-provider";
import { useToast } from "@/components/ui/toast";
import { COMMON_TIMEZONES } from "@/lib/demo-data";
import type { CampaignColorId } from "@/lib/tokens";
import type { LiveBookingDeskData } from "@/features/scheduling/server/booking-service";
import { cn } from "@/lib/utils";

const HOLD_DURATION_SEC = 300; // 5-minute hold

function toColorId(n: number): CampaignColorId {
  return ((((Math.abs(n) - 1) % 12) + 1) as CampaignColorId);
}

function RingCountdown({
  secondsLeft,
  total = HOLD_DURATION_SEC,
}: {
  secondsLeft: number;
  total?: number;
}) {
  const radius = 16;
  const circumference = 2 * Math.PI * radius;
  const progress = Math.max(0, Math.min(1, secondsLeft / total));
  const strokeDashoffset = circumference * (1 - progress);
  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const isUrgent = secondsLeft <= 60;

  return (
    <div className="inline-flex items-center gap-2">
      <div className="relative flex h-10 w-10 items-center justify-center">
        <svg className="-rotate-90" width="40" height="40" viewBox="0 0 40 40" aria-hidden="true">
          <circle
            cx="20"
            cy="20"
            r={radius}
            fill="none"
            className="stroke-border-default"
            strokeWidth="2.5"
          />
          <circle
            cx="20"
            cy="20"
            r={radius}
            fill="none"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            strokeWidth="2.5"
            className={cn(
              "transition-[stroke-dashoffset] duration-700 ease-linear",
              isUrgent ? "stroke-danger" : "stroke-warning",
            )}
          />
        </svg>
        <span
          className={cn(
            "absolute font-mono text-[10px] font-semibold tabular-nums",
            isUrgent ? "text-danger" : "text-fg-primary",
          )}
        >
          {mins}:{String(secs).padStart(2, "0")}
        </span>
      </div>
      <div className="leading-tight">
        <div className="text-[11px] font-semibold text-fg-primary">
          {secondsLeft > 0 ? "Slot held" : "Hold expired"}
        </div>
        <div className="text-[10px] text-fg-tertiary">5-min Postgres lock</div>
      </div>
    </div>
  );
}

export function AgentSlotPicker({ initialData }: { initialData: LiveBookingDeskData }) {
  const { theme, toggleTheme } = useTheme();
  const { toast } = useToast();

  const [deskData, setDeskData] = React.useState<LiveBookingDeskData>(initialData);
  const [viewerTimezone, setViewerTimezone] = React.useState(initialData.viewerTimezone);
  const [refreshingSlots, setRefreshingSlots] = React.useState(false);

  const [selectedDayIso, setSelectedDayIso] = React.useState(
    initialData.days[0]?.dateIso ?? "",
  );
  const [repFilter, setRepFilter] = React.useState<string>("all");
  const [hoveredSlotId, setHoveredSlotId] = React.useState<string | null>(null);
  const [selectedSlotId, setSelectedSlotId] = React.useState<string | null>(null);
  const [selectedRepId, setSelectedRepId] = React.useState<string>(
    initialData.reps[0]?.id ?? "",
  );
  const [activeHold, setActiveHold] = React.useState<{
    holdId: string;
    expiresAtMs: number;
  } | null>(null);
  const [holdSeconds, setHoldSeconds] = React.useState<number>(0);
  const [holdingSlot, setHoldingSlot] = React.useState(false);

  const [bookedConfirmation, setBookedConfirmation] = React.useState<{
    bookingId: string;
    prospectName: string;
    company: string;
    email: string;
    repName: string;
    dayLabel: string;
    timeLabel: string;
    roomSlug: string;
    googleEventId: string | null;
    googleWarning: string | null;
  } | null>(null);

  // Intake form fields
  const [prospectName, setProspectName] = React.useState("");
  const [company, setCompany] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [customAnswers, setCustomAnswers] = React.useState<Record<string, string | boolean>>({});
  const [duplicateWarning, setDuplicateWarning] = React.useState<string | null>(null);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const { campaign, reps, days, revokedRepNames, intakeFields = [] } = deskData;
  const repById = React.useMemo(() => {
    const map = new Map(reps.map((r) => [r.id, r]));
    return map;
  }, [reps]);

  const activeDay =
    days.find((d) => d.dateIso === selectedDayIso) ?? days[0] ?? null;

  const visibleSlots = React.useMemo(() => {
    if (!activeDay) return [];
    if (repFilter === "all") return activeDay.slots;
    return activeDay.slots.filter((s) => s.repIds.includes(repFilter));
  }, [activeDay, repFilter]);

  const hoveredSlot = visibleSlots.find((s) => s.id === hoveredSlotId) ?? null;
  const hoveredRepSet = React.useMemo(
    () => new Set(hoveredSlot?.repIds ?? []),
    [hoveredSlot],
  );
  const selectedSlot = activeDay?.slots.find((s) => s.id === selectedSlotId) ?? null;

  // Countdown synced to real Postgres SlotHold expiresAt
  React.useEffect(() => {
    if (!activeHold || bookedConfirmation) return;
    const tick = () => {
      const remaining = Math.max(
        0,
        Math.ceil((activeHold.expiresAtMs - Date.now()) / 1000),
      );
      setHoldSeconds(remaining);
    };
    tick();
    const interval = window.setInterval(tick, 1000);
    return () => window.clearInterval(interval);
  }, [activeHold, bookedConfirmation]);

  const reloadSlots = React.useCallback(
    async (tz: string) => {
      setRefreshingSlots(true);
      try {
        const res = await fetch(
          `/api/campaigns/${encodeURIComponent(campaign.bookingSlug)}/slots?tz=${encodeURIComponent(tz)}`,
        );
        if (!res.ok) return;
        const fresh = (await res.json()) as LiveBookingDeskData;
        setDeskData(fresh);
        if (fresh.days.length > 0 && !fresh.days.some((d) => d.dateIso === selectedDayIso)) {
          setSelectedDayIso(fresh.days[0]!.dateIso);
        }
      } finally {
        setRefreshingSlots(false);
      }
    },
    [campaign.bookingSlug, selectedDayIso],
  );

  const requestHold = async (startUtc: string, endUtc: string, hostUserId: string) => {
    setHoldingSlot(true);
    setFormError(null);
    setDuplicateWarning(null);
    try {
      const res = await fetch(
        `/api/campaigns/${encodeURIComponent(campaign.bookingSlug)}/holds`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ startUtc, endUtc, hostUserId }),
        },
      );
      const data = (await res.json()) as {
        hold?: { holdId: string; hostUserId: string; expiresAt: string };
        error?: string;
      };
      if (!res.ok || !data.hold) {
        toast({
          tone: "warning",
          title: "Slot unavailable",
          description: data.error ?? "Another agent just held this slot.",
        });
        await reloadSlots(viewerTimezone);
        return false;
      }
      setActiveHold({
        holdId: data.hold.holdId,
        expiresAtMs: new Date(data.hold.expiresAt).getTime(),
      });
      setHoldSeconds(HOLD_DURATION_SEC);
      return true;
    } finally {
      setHoldingSlot(false);
    }
  };

  const handleSelectSlot = async (slotId: string, startUtc: string, endUtc: string, repIds: string[]) => {
    const preferredRep =
      repFilter !== "all" && repIds.includes(repFilter)
        ? repFilter
        : repIds[0] ?? reps[0]?.id ?? "";
    setSelectedSlotId(slotId);
    setSelectedRepId(preferredRep);
    setBookedConfirmation(null);
    if (preferredRep) {
      await requestHold(startUtc, endUtc, preferredRep);
    }
  };

  const handleSwitchRepOnHeldSlot = async (nextRepId: string) => {
    setSelectedRepId(nextRepId);
    if (selectedSlot) {
      await requestHold(selectedSlot.startUtc, selectedSlot.endUtc, nextRepId);
    }
  };

  const submitBooking = async (allowDuplicate: boolean) => {
    if (!selectedSlot || !activeDay) return;
    setSubmitting(true);
    setFormError(null);

    try {
      const res = await fetch(
        `/api/campaigns/${encodeURIComponent(campaign.bookingSlug)}/bookings`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            startUtc: selectedSlot.startUtc,
            endUtc: selectedSlot.endUtc,
            hostUserId: selectedRepId || undefined,
            holdId: activeHold?.holdId,
            prospectName,
            company,
            prospectEmail: email,
            phone,
            notes,
            intakeAnswers: customAnswers,
            prospectTimezone: viewerTimezone,
            allowDuplicate,
          }),
        },
      );

      const data = (await res.json()) as {
        status?: "confirmed" | "duplicate_warning";
        message?: string;
        error?: string;
        booking?: {
          id: string;
          repName: string;
          roomSlug: string;
          googleEventId: string | null;
          googleWarning: string | null;
        };
      };

      if (!res.ok) {
        setFormError(data.error ?? "Booking failed. Please pick another slot.");
        await reloadSlots(viewerTimezone);
        return;
      }

      if (data.status === "duplicate_warning") {
        setDuplicateWarning(data.message ?? "Prospect already has a booking in this campaign.");
        return;
      }

      if (data.status === "confirmed" && data.booking) {
        setDuplicateWarning(null);
        setActiveHold(null);
        setBookedConfirmation({
          bookingId: data.booking.id,
          prospectName: prospectName.trim(),
          company: company.trim(),
          email: email.trim(),
          repName: data.booking.repName,
          dayLabel: `${activeDay.weekday}, ${activeDay.monthShort} ${activeDay.dayNum}`,
          timeLabel: `${selectedSlot.viewerStartLabel} – ${selectedSlot.viewerEndLabel}`,
          roomSlug: data.booking.roomSlug,
          googleEventId: data.booking.googleEventId,
          googleWarning: data.booking.googleWarning,
        });
        toast({
          tone: "success",
          title: `Booked ${campaign.code} with ${data.booking.repName}`,
          description: data.booking.googleEventId
            ? `Google Calendar event created & invite sent to ${email.trim()}.`
            : `Confirmed in PostgreSQL (${data.booking.googleWarning ?? "local booking"}).`,
        });
        await reloadSlots(viewerTimezone);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const tzOptions = React.useMemo(() => {
    if (COMMON_TIMEZONES.some((t) => t.value === viewerTimezone)) return COMMON_TIMEZONES;
    return [{ value: viewerTimezone, label: viewerTimezone }, ...COMMON_TIMEZONES];
  }, [viewerTimezone]);

  const connectedRepsCount = reps.filter((r) => r.calendarStatus === "CONNECTED").length;

  return (
    <div className="min-h-screen bg-canvas text-fg-primary">
      {/* Agent Desk Top Bar */}
      <header className="surface-glass-chrome sticky top-0 z-30 border-b border-border-default">
        <div className="mx-auto flex h-14 max-w-[1380px] items-center justify-between gap-3 px-4 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <Button asChild variant="ghost" size="sm" className="h-8 gap-1.5 px-2 text-xs">
              <Link href="/">
                <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span className="hidden sm:inline">Dashboard</span>
              </Link>
            </Button>
            <span aria-hidden="true" className="h-4 w-px bg-border-subtle" />
            <div className="flex min-w-0 items-center gap-2">
              <BrandMark size={24} />
              <span className="truncate text-xs font-semibold text-fg-primary">
                DemandFlow Connect · Agent Desk
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="hidden items-center gap-2 rounded-pill border border-border-subtle bg-surface px-2.5 py-1 text-xs text-fg-secondary sm:flex">
              <Avatar name={deskData.agentName} colorId={4} size="xs" />
              <span>{deskData.agentName}</span>
            </div>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Refresh availability"
              onClick={() => reloadSlots(viewerTimezone)}
            >
              <RefreshCw
                className={cn("h-4 w-4", refreshingSlots && "animate-spin")}
                strokeWidth={1.5}
              />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Toggle theme"
              onClick={toggleTheme}
            >
              {theme === "dark" ? (
                <Sun className="h-4 w-4" strokeWidth={1.5} />
              ) : (
                <Moon className="h-4 w-4" strokeWidth={1.5} />
              )}
            </Button>
          </div>
        </div>
      </header>

      <PageTransition>
        {/* Campaign Context Header */}
        <section className="hero-glow border-b border-border-subtle px-4 py-4 sm:py-6 lg:px-8">
          <div className="mx-auto flex max-w-[1380px] flex-col gap-3 sm:gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="code">Client {campaign.clientCode}</Badge>
                <CampaignBadge
                  code={campaign.code}
                  name={campaign.clientName}
                  colorId={toColorId(campaign.colorId)}
                />
                <Badge variant={connectedRepsCount > 0 ? "success" : "neutral"}>
                  {connectedRepsCount > 0
                    ? `${connectedRepsCount}/${reps.length} Google Calendars synced`
                    : "UTC slot engine live"}
                </Badge>
              </div>
              <h1 className="mt-2 text-xl font-semibold tracking-[-0.025em] text-fg-primary sm:text-2xl">
                {campaign.name}
              </h1>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-fg-secondary sm:mt-2">
                <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                  <Clock className="h-3.5 w-3.5 text-fg-tertiary" strokeWidth={1.5} />
                  {campaign.durationMin}m meeting · {campaign.bufferBefore}m/{campaign.bufferAfter}m buffer
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5 text-fg-tertiary" strokeWidth={1.5} />
                  {campaign.assignmentMode.replaceAll("_", " ")} · {reps.length} reps
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="w-full sm:w-56">
                <Combobox
                  value={viewerTimezone}
                  onChange={(tz) => {
                    setViewerTimezone(tz);
                    reloadSlots(tz);
                  }}
                  options={tzOptions}
                  searchPlaceholder="Viewer timezone…"
                  leadingIcon={<Globe className="h-3.5 w-3.5" strokeWidth={1.5} />}
                />
              </div>

              {/* Rep Filter Pills */}
              <div className="no-scrollbar -mx-4 flex items-center gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
                <button
                  type="button"
                  onClick={() => setRepFilter("all")}
                  className={cn(
                    "shrink-0 rounded-pill border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                    repFilter === "all"
                      ? "border-accent-border bg-accent-soft text-accent"
                      : "border-border-subtle bg-surface text-fg-secondary hover:border-border-default hover:text-fg-primary",
                  )}
                >
                  All reps ({reps.length})
                </button>
                {reps.map((rep) => {
                  const active = repFilter === rep.id;
                  return (
                    <button
                      key={rep.id}
                      type="button"
                      onClick={() => setRepFilter(active ? "all" : rep.id)}
                      className={cn(
                        "inline-flex shrink-0 items-center gap-1.5 rounded-pill border py-1 pr-3 pl-1.5 text-xs font-medium transition-colors cursor-pointer",
                        active
                          ? "border-accent-border bg-accent-soft text-fg-primary"
                          : "border-border-subtle bg-surface text-fg-secondary hover:border-border-default hover:text-fg-primary",
                      )}
                    >
                      <Avatar name={rep.name} colorId={toColorId(rep.avatarColor)} size="xs" />
                      <span>{rep.name.split(" ")[0]}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Revoked token graceful alert */}
        {revokedRepNames.length > 0 && (
          <div className="mx-auto max-w-[1380px] px-4 pt-4 lg:px-8">
            <div className="flex items-center gap-2.5 rounded-control border border-warning-border bg-warning-soft px-3.5 py-2.5 text-xs text-warning">
              <AlertTriangle className="h-4 w-4 shrink-0" strokeWidth={1.75} />
              <span>
                Google Calendar token revoked for{" "}
                <strong>{revokedRepNames.join(", ")}</strong>. Their slots are paused until they
                reconnect in Settings.
              </span>
            </div>
          </div>
        )}

        {/* Main Split: Day Strip + Slot Grid (Left) | Held Slot Intake Form (Right) */}
        <div className="mx-auto grid max-w-[1380px] grid-cols-1 gap-5 px-4 py-4 sm:gap-6 sm:py-6 lg:grid-cols-12 lg:px-8">
          {/* Left 7 cols */}
          <div className="space-y-4 sm:space-y-5 lg:col-span-7">
            {days.length === 0 ? (
              <EmptyState
                variant="calendar"
                title="No open slots available right now"
                description="All assigned reps are booked, outside working hours, or no reps are assigned to this campaign yet."
                action={
                  <Button asChild size="sm" variant="secondary">
                    <Link href="/campaigns">Review campaign team &amp; rules</Link>
                  </Button>
                }
              />
            ) : (
              <>
                {/* Horizontal Day Strip with Availability Density Bars */}
                <div>
                  <div className="mb-2.5 flex items-center justify-between">
                    <span className="text-xs font-semibold tracking-wider text-fg-tertiary uppercase">
                      Select Day · {viewerTimezone}
                    </span>
                    <span className="text-xs text-fg-tertiary">
                      Density bar = open capacity
                    </span>
                  </div>

                  <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-7 sm:overflow-visible sm:px-0 sm:pb-0">
                    {days.slice(0, 7).map((day) => {
                      const selected = day.dateIso === activeDay?.dateIso;
                      const barWidth = `${Math.round(day.density * 100)}%`;
                      return (
                        <button
                          key={day.dateIso}
                          type="button"
                          onClick={() => {
                            setSelectedDayIso(day.dateIso);
                            setSelectedSlotId(null);
                            setActiveHold(null);
                          }}
                          className={cn(
                            "group flex min-w-[78px] shrink-0 snap-start flex-col items-center rounded-card border px-2.5 py-2.5 text-center transition-all duration-150 sm:min-w-0 sm:py-3 cursor-pointer",
                            selected
                              ? "border-accent bg-accent-soft shadow-[0_0_24px_-8px_var(--accent-glow)]"
                              : "border-border-subtle bg-surface hover:border-border-strong",
                          )}
                        >
                          <span
                            className={cn(
                              "text-[11px] font-medium",
                              selected ? "text-accent" : "text-fg-tertiary",
                            )}
                          >
                            {day.weekday}
                          </span>
                          <span className="mt-0.5 font-mono text-lg font-semibold text-fg-primary tabular-nums">
                            {day.dayNum}
                          </span>
                          <span className="font-mono text-[10px] text-fg-tertiary tabular-nums">
                            {day.openSlotsCount} open
                          </span>

                          <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-pill bg-muted">
                            <div
                              style={{ width: barWidth }}
                              className={cn(
                                "h-full rounded-pill transition-all duration-200",
                                selected
                                  ? "bg-accent"
                                  : day.density >= 0.75
                                    ? "bg-success"
                                    : day.density >= 0.45
                                      ? "bg-accent/70"
                                      : "bg-warning",
                              )}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Cross-Slot Hover Hint Bar */}
                <div className="flex min-h-[38px] flex-wrap items-center justify-between gap-2 rounded-control border border-border-subtle bg-surface/80 px-3.5 py-2 text-xs">
                  {hoveredSlot ? (
                    <div className="flex items-center gap-2 text-fg-primary">
                      <Sparkles className="h-3.5 w-3.5 text-accent" strokeWidth={1.75} />
                      <span>
                        Highlighting other free slots for{" "}
                        <strong className="font-medium">
                          {hoveredSlot.repIds
                            .map((id) => repById.get(id)?.name ?? "Rep")
                            .join(" & ")}
                        </strong>
                      </span>
                    </div>
                  ) : (
                    <span className="text-fg-secondary">
                      Click any slot to place a 5-minute Postgres hold on{" "}
                      <strong className="font-medium text-fg-primary">
                        {activeDay?.weekday}, {activeDay?.monthShort} {activeDay?.dayNum}
                      </strong>
                      .
                    </span>
                  )}
                  <span className="font-mono text-[11px] text-fg-tertiary tabular-nums">
                    {visibleSlots.length} open
                  </span>
                </div>

                {/* Slot Grid */}
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {visibleSlots.map((slot) => {
                    const isSelected = selectedSlotId === slot.id && !bookedConfirmation;
                    const sharesHoveredRep =
                      hoveredSlot !== null &&
                      hoveredSlot.id !== slot.id &&
                      slot.repIds.some((id) => hoveredRepSet.has(id));
                    const dimmedByHover =
                      hoveredSlot !== null &&
                      hoveredSlot.id !== slot.id &&
                      !sharesHoveredRep;
                    const slotReps = slot.repIds
                      .map((id) => repById.get(id))
                      .filter((r): r is NonNullable<typeof r> => Boolean(r));

                    return (
                      <button
                        key={slot.id}
                        type="button"
                        disabled={holdingSlot}
                        onMouseEnter={() => setHoveredSlotId(slot.id)}
                        onMouseLeave={() => setHoveredSlotId(null)}
                        onFocus={() => setHoveredSlotId(slot.id)}
                        onBlur={() => setHoveredSlotId(null)}
                        onClick={() =>
                          handleSelectSlot(slot.id, slot.startUtc, slot.endUtc, slot.repIds)
                        }
                        className={cn(
                          "group relative flex items-center justify-between gap-3 rounded-card border p-3.5 text-left transition-all duration-150 active:scale-[0.99] cursor-pointer",
                          isSelected
                            ? "border-accent bg-accent-soft shadow-[0_0_24px_-8px_var(--accent-glow)]"
                            : sharesHoveredRep
                              ? "border-accent/70 bg-accent-soft/45 ring-1 ring-accent/35"
                              : "border-border-subtle bg-surface hover:border-border-strong",
                          dimmedByHover && "opacity-45",
                        )}
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-sm font-semibold text-fg-primary tabular-nums">
                              {slot.viewerStartLabel}
                            </span>
                            <span className="font-mono text-xs text-fg-tertiary tabular-nums">
                              – {slot.viewerEndLabel}
                            </span>
                          </div>
                          <div className="mt-1 text-[11px] text-fg-secondary">
                            {slotReps.length === 1
                              ? `${slotReps[0]!.name} free`
                              : `${slotReps.length} reps available`}
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5">
                          <AvatarStack
                            items={slotReps.map((r) => ({
                              id: r.id,
                              name: r.name,
                              colorId: toColorId(r.avatarColor),
                            }))}
                            size="sm"
                            highlightedIds={hoveredSlot ? hoveredRepSet : undefined}
                          />
                          {isSelected && (
                            <span className="flex h-5 w-5 items-center justify-center rounded-pill bg-accent text-accent-foreground">
                              <Check className="h-3 w-3" strokeWidth={2.5} />
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>

          {/* Right 5 cols: Held Slot + Intake Form OR Animated Confirmation Card */}
          <div className="lg:col-span-5">
            <AnimatePresence mode="wait">
              {bookedConfirmation ? (
                <motion.div
                  key="confirmed"
                  initial={{ opacity: 0, y: 8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.24, ease: EASE_OUT }}
                >
                  <Card className="border-success-border p-6">
                    <div className="flex flex-col items-center text-center">
                      <CheckmarkDraw size={52} />
                      <Badge variant="success" className="mt-3">
                        {bookedConfirmation.googleEventId
                          ? "Confirmed & Google event created"
                          : "Confirmed in PostgreSQL"}
                      </Badge>
                      <h2 className="mt-2.5 text-lg font-semibold tracking-[-0.02em] text-fg-primary">
                        Meeting locked on rep calendar
                      </h2>
                      <p className="mt-1 text-xs text-fg-secondary">
                        {bookedConfirmation.googleEventId
                          ? `Google Calendar event created with ${bookedConfirmation.email} invited.`
                          : bookedConfirmation.googleWarning ??
                            `Booking recorded for ${bookedConfirmation.email}.`}
                      </p>
                    </div>

                    <div className="mt-5 space-y-2.5 rounded-control border border-border-subtle bg-muted/50 p-4 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-fg-tertiary">Prospect</span>
                        <span className="font-medium text-fg-primary">
                          {bookedConfirmation.prospectName} · {bookedConfirmation.company}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-fg-tertiary">Assigned Rep</span>
                        <span className="font-medium text-fg-primary">
                          {bookedConfirmation.repName}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-fg-tertiary">Date &amp; Time</span>
                        <span className="font-mono font-medium text-fg-primary tabular-nums">
                          {bookedConfirmation.dayLabel} · {bookedConfirmation.timeLabel}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-fg-tertiary">Room</span>
                        <Link
                          href={`/room/${bookedConfirmation.bookingId}`}
                          className="inline-flex items-center gap-1 font-mono text-live hover:underline"
                        >
                          <Video className="h-3 w-3" strokeWidth={1.5} />
                          Join video room
                        </Link>
                      </div>
                    </div>

                    <div className="mt-5 flex flex-col gap-2 sm:flex-row">
                      <Button asChild size="sm" className="flex-1 gap-1.5">
                        <Link href={`/room/${bookedConfirmation.bookingId}`}>
                          <Video className="h-3.5 w-3.5" strokeWidth={1.75} />
                          Open meeting room
                        </Link>
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        className="flex-1"
                        onClick={() => {
                          setBookedConfirmation(null);
                          setSelectedSlotId(null);
                          setProspectName("");
                          setCompany("");
                          setEmail("");
                          setPhone("");
                          setNotes("");
                          setCustomAnswers({});
                        }}
                      >
                        Book another slot
                      </Button>
                      <Button asChild variant="ghost" size="sm">
                        <Link href="/">Dashboard</Link>
                      </Button>
                    </div>
                  </Card>
                </motion.div>
              ) : (
                <motion.div
                  key="intake"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2, ease: EASE_OUT }}
                >
                  <Card className="sticky top-20 p-5">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-4">
                      <div>
                        <span className="text-[11px] font-semibold tracking-wider text-fg-tertiary uppercase">
                          Selected Slot
                        </span>
                        <div className="mt-1 flex items-center gap-2 font-mono text-base font-semibold text-fg-primary tabular-nums">
                          <CalendarCheck2 className="h-4 w-4 text-accent" strokeWidth={1.75} />
                          <span>
                            {selectedSlot && activeDay
                              ? `${activeDay.weekday} ${activeDay.dayNum} ${activeDay.monthShort} · ${selectedSlot.viewerStartLabel}`
                              : "Select a slot to hold"}
                          </span>
                        </div>
                      </div>

                      {activeHold && <RingCountdown secondsLeft={holdSeconds} />}
                    </div>

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        submitBooking(false);
                      }}
                      className="mt-4 space-y-3.5"
                    >
                      {selectedSlot && (
                        <div>
                          <label className="mb-1.5 block text-xs font-medium text-fg-secondary">
                            Assign sales rep ({campaign.assignmentMode.replaceAll("_", " ")})
                          </label>
                          <div className="flex flex-wrap gap-1.5">
                            {selectedSlot.repIds.map((repId) => {
                              const rep = repById.get(repId);
                              if (!rep) return null;
                              const chosen = selectedRepId === rep.id;
                              return (
                                <button
                                  key={rep.id}
                                  type="button"
                                  onClick={() => handleSwitchRepOnHeldSlot(rep.id)}
                                  className={cn(
                                    "inline-flex items-center gap-2 rounded-control border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                                    chosen
                                      ? "border-accent bg-accent-soft text-fg-primary"
                                      : "border-border-subtle bg-muted/40 text-fg-secondary hover:border-border-default",
                                  )}
                                >
                                  <Avatar
                                    name={rep.name}
                                    colorId={toColorId(rep.avatarColor)}
                                    size="xs"
                                  />
                                  <span>{rep.name}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label
                            htmlFor="agent-prospect-name"
                            className="mb-1.5 block text-xs font-medium text-fg-secondary"
                          >
                            Prospect name *
                          </label>
                          <Input
                            id="agent-prospect-name"
                            required
                            placeholder="Siddharth Malhotra"
                            value={prospectName}
                            onChange={(e) => setProspectName(e.target.value)}
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="agent-company"
                            className="mb-1.5 block text-xs font-medium text-fg-secondary"
                          >
                            Company *
                          </label>
                          <Input
                            id="agent-company"
                            required
                            placeholder="Stratos Payments"
                            value={company}
                            onChange={(e) => setCompany(e.target.value)}
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label
                            htmlFor="agent-email"
                            className="mb-1.5 block text-xs font-medium text-fg-secondary"
                          >
                            Work email *
                          </label>
                          <Input
                            id="agent-email"
                            type="email"
                            required
                            placeholder="prospect@company.io"
                            value={email}
                            onChange={(e) => {
                              setEmail(e.target.value);
                              setDuplicateWarning(null);
                            }}
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="agent-phone"
                            className="mb-1.5 block text-xs font-medium text-fg-secondary"
                          >
                            Phone
                          </label>
                          <Input
                            id="agent-phone"
                            placeholder="+91 98204 51209"
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                          />
                        </div>
                      </div>

                      {intakeFields.length > 0 && (
                        <div className="space-y-3 border-t border-border-subtle pt-3">
                          <div className="text-[11px] font-semibold tracking-wider text-fg-tertiary uppercase">
                            Campaign qualification fields
                          </div>
                          {intakeFields.map((field) => {
                            const fieldId = `agent-custom-${field.id}`;
                            const rawVal = customAnswers[field.label];
                            return (
                              <div key={field.id}>
                                {field.type === "CHECKBOX" ? (
                                  <label
                                    htmlFor={fieldId}
                                    className="flex items-center gap-2 text-xs text-fg-secondary cursor-pointer"
                                  >
                                    <input
                                      id={fieldId}
                                      type="checkbox"
                                      required={field.required}
                                      checked={Boolean(rawVal)}
                                      onChange={(e) =>
                                        setCustomAnswers((prev) => ({
                                          ...prev,
                                          [field.label]: e.target.checked,
                                        }))
                                      }
                                      className="h-4 w-4 rounded border-border-default accent-accent"
                                    />
                                    <span>
                                      {field.label}
                                      {field.required ? " *" : ""}
                                    </span>
                                  </label>
                                ) : (
                                  <>
                                    <label
                                      htmlFor={fieldId}
                                      className="mb-1.5 block text-xs font-medium text-fg-secondary"
                                    >
                                      {field.label}
                                      {field.required ? " *" : ""}
                                    </label>
                                    {field.type === "SELECT" && field.options.length > 0 ? (
                                      <select
                                        id={fieldId}
                                        required={field.required}
                                        value={typeof rawVal === "string" ? rawVal : ""}
                                        onChange={(e) =>
                                          setCustomAnswers((prev) => ({
                                            ...prev,
                                            [field.label]: e.target.value,
                                          }))
                                        }
                                        className="surface-neu-inset w-full rounded-control border border-border-subtle px-3 py-2 text-sm text-fg-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
                                      >
                                        <option value="">Select an option…</option>
                                        {field.options.map((opt) => (
                                          <option key={opt} value={opt}>
                                            {opt}
                                          </option>
                                        ))}
                                      </select>
                                    ) : field.type === "TEXTAREA" ? (
                                      <textarea
                                        id={fieldId}
                                        rows={2}
                                        required={field.required}
                                        value={typeof rawVal === "string" ? rawVal : ""}
                                        onChange={(e) =>
                                          setCustomAnswers((prev) => ({
                                            ...prev,
                                            [field.label]: e.target.value,
                                          }))
                                        }
                                        className="surface-neu-inset w-full resize-none rounded-control border border-border-subtle px-3 py-2 text-sm text-fg-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
                                      />
                                    ) : (
                                      <Input
                                        id={fieldId}
                                        type={
                                          field.type === "EMAIL"
                                            ? "email"
                                            : field.type === "PHONE"
                                              ? "tel"
                                              : "text"
                                        }
                                        required={field.required}
                                        value={typeof rawVal === "string" ? rawVal : ""}
                                        onChange={(e) =>
                                          setCustomAnswers((prev) => ({
                                            ...prev,
                                            [field.label]: e.target.value,
                                          }))
                                        }
                                      />
                                    )}
                                  </>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}

                      <div>
                        <label
                          htmlFor="agent-notes"
                          className="mb-1.5 block text-xs font-medium text-fg-secondary"
                        >
                          Qualification notes
                        </label>
                        <textarea
                          id="agent-notes"
                          rows={3}
                          placeholder="Discovery context, seat count, timeline…"
                          value={notes}
                          onChange={(e) => setNotes(e.target.value)}
                          className="surface-neu-inset w-full resize-none rounded-control border border-border-subtle px-3 py-2 text-sm text-fg-primary placeholder:text-fg-tertiary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
                        />
                      </div>

                      {duplicateWarning && (
                        <div className="space-y-2 rounded-control border border-warning-border bg-warning-soft p-3 text-xs text-warning">
                          <div className="flex items-start gap-2">
                            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                            <span>{duplicateWarning}</span>
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            loading={submitting}
                            onClick={() => submitBooking(true)}
                          >
                            Book anyway
                          </Button>
                        </div>
                      )}

                      {formError && (
                        <div
                          role="alert"
                          className="rounded-control border border-danger-border bg-danger-soft px-3 py-2 text-xs text-danger"
                        >
                          {formError}
                        </div>
                      )}

                      <Button
                        type="submit"
                        disabled={!selectedSlot || holdingSlot}
                        loading={submitting}
                        loadingText="Re-checking calendar & locking slot…"
                        className="w-full"
                        size="lg"
                      >
                        Confirm booking &amp; create calendar event
                      </Button>

                      <div className="flex items-center justify-center gap-1.5 text-[11px] text-fg-tertiary">
                        <ShieldCheck className="h-3.5 w-3.5 text-success" strokeWidth={1.5} />
                        <span>Live free/busy re-check + Postgres GiST exclusion lock</span>
                      </div>
                    </form>
                  </Card>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </PageTransition>
    </div>
  );
}
