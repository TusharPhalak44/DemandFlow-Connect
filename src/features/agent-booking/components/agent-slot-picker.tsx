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
import { CheckmarkDraw, EASE_OUT, PageTransition } from "@/components/motion/primitives";
import { useTheme } from "@/components/providers/theme-provider";
import { useToast } from "@/components/ui/toast";
import {
  AGENT_BOOKING_DAYS,
  DEMO_CAMPAIGNS,
  getMemberById,
  type AgentSlotDay,
} from "@/lib/demo-data";
import { cn } from "@/lib/utils";

const HOLD_DURATION_SEC = 300; // 5-minute hold

function RingCountdown({ secondsLeft, total = HOLD_DURATION_SEC }: { secondsLeft: number; total?: number }) {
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
        <div className="text-[11px] font-semibold text-fg-primary">Slot held</div>
        <div className="text-[10px] text-fg-tertiary">Lock prevents double booking</div>
      </div>
    </div>
  );
}

export function AgentSlotPicker({ bookingSlug }: { bookingSlug: string }) {
  const { theme, toggleTheme } = useTheme();
  const { toast } = useToast();

  const campaign =
    DEMO_CAMPAIGNS.find((c) => c.bookingSlug === bookingSlug) ?? DEMO_CAMPAIGNS[0]!;
  const assignedReps = campaign.repIds.map((id) => getMemberById(id));

  const [selectedDayIso, setSelectedDayIso] = React.useState(AGENT_BOOKING_DAYS[0]!.dateIso);
  const [repFilter, setRepFilter] = React.useState<string>("all");
  const [hoveredSlotId, setHoveredSlotId] = React.useState<string | null>(null);
  const [selectedSlotId, setSelectedSlotId] = React.useState<string | null>(
    AGENT_BOOKING_DAYS[0]!.slots[1]?.id ?? null,
  );
  const [selectedRepId, setSelectedRepId] = React.useState<string>(campaign.repIds[0]!);
  const [holdSeconds, setHoldSeconds] = React.useState<number>(HOLD_DURATION_SEC);
  const [bookedConfirmation, setBookedConfirmation] = React.useState<{
    prospectName: string;
    company: string;
    email: string;
    repName: string;
    dayLabel: string;
    timeLabel: string;
  } | null>(null);

  // Intake form fields
  const [prospectName, setProspectName] = React.useState("Siddharth Malhotra");
  const [company, setCompany] = React.useState("Stratos Payments");
  const [email, setEmail] = React.useState("siddharth@stratospay.io");
  const [phone, setPhone] = React.useState("+91 98204 51209");
  const [notes, setNotes] = React.useState("Evaluating multi-region cloud rollout for Q1; 180 engineering seats.");
  const [submitting, setSubmitting] = React.useState(false);

  const activeDay: AgentSlotDay =
    AGENT_BOOKING_DAYS.find((d) => d.dateIso === selectedDayIso) ?? AGENT_BOOKING_DAYS[0]!;

  const visibleSlots = React.useMemo(() => {
    if (repFilter === "all") return activeDay.slots;
    return activeDay.slots.filter((s) => s.repIds.includes(repFilter));
  }, [activeDay, repFilter]);

  const hoveredSlot = visibleSlots.find((s) => s.id === hoveredSlotId) ?? null;
  const hoveredRepSet = React.useMemo(
    () => new Set(hoveredSlot?.repIds ?? []),
    [hoveredSlot],
  );

  const selectedSlot = activeDay.slots.find((s) => s.id === selectedSlotId) ?? null;

  // Countdown tick whenever a slot is held
  React.useEffect(() => {
    if (!selectedSlot || bookedConfirmation) return;
    const interval = window.setInterval(() => {
      setHoldSeconds((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [selectedSlot, bookedConfirmation]);

  const handleSelectSlot = (slotId: string, repIds: string[]) => {
    setSelectedSlotId(slotId);
    setSelectedRepId(repIds[0] ?? campaign.repIds[0]!);
    setHoldSeconds(HOLD_DURATION_SEC);
    setBookedConfirmation(null);
  };

  const isDuplicateProspect = email.trim().toLowerCase() === "maya@kinetix.io";

  const handleConfirmBooking = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSlot) return;
    setSubmitting(true);
    window.setTimeout(() => {
      const rep = getMemberById(selectedRepId);
      setSubmitting(false);
      setBookedConfirmation({
        prospectName: prospectName.trim() || "Prospect",
        company: company.trim() || "Company",
        email: email.trim(),
        repName: rep.name,
        dayLabel: `${activeDay.weekday}, ${activeDay.monthShort} ${activeDay.dayNum}`,
        timeLabel: `${selectedSlot.timeLabel} – ${selectedSlot.endLabel}`,
      });
      toast({
        tone: "success",
        title: `Booked ${campaign.code} with ${rep.name}`,
        description: `Google Calendar event created & .ics invite sent to ${email.trim()}.`,
      });
    }, 360);
  };

  return (
    <div className="min-h-screen bg-canvas text-fg-primary">
      {/* Agent Desk Top Bar */}
      <header className="sticky top-0 z-30 border-b border-border-subtle bg-canvas/85 backdrop-blur-md">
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
                Agent Booking Desk
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="hidden items-center gap-2 rounded-pill border border-border-subtle bg-surface px-2.5 py-1 text-xs text-fg-secondary sm:flex">
              <Avatar name="Rohan Verma" colorId={4} size="xs" />
              <span>Rohan Verma · SDR</span>
            </div>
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
                  colorId={campaign.colorId}
                />
                <Badge variant="success">Calendar live</Badge>
              </div>
              <h1 className="mt-2 text-xl font-semibold tracking-[-0.025em] text-fg-primary sm:text-2xl">
                {campaign.name}
              </h1>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-fg-secondary sm:mt-2">
                <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                  <Clock className="h-3.5 w-3.5 text-fg-tertiary" strokeWidth={1.5} />
                  {campaign.durationMin}m meeting · {campaign.bufferMin}m buffer
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Globe className="h-3.5 w-3.5 text-fg-tertiary" strokeWidth={1.5} />
                  {campaign.timezone} (IST)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5 text-fg-tertiary" strokeWidth={1.5} />
                  {campaign.assignmentMode} · {assignedReps.length} reps active
                </span>
              </div>
            </div>

            {/* Rep Filter Pills (horizontal single-row on mobile) */}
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
                All reps ({assignedReps.length})
              </button>
              {assignedReps.map((rep) => {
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
                    <Avatar name={rep.name} colorId={rep.avatarColor} size="xs" />
                    <span>{rep.name.split(" ")[0]}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Main Split: Day Strip + Slot Grid (Left) | Held Slot Intake Form (Right) */}
        <div className="mx-auto grid max-w-[1380px] grid-cols-1 gap-5 px-4 py-4 sm:gap-6 sm:py-6 lg:grid-cols-12 lg:px-8">
          {/* Left 7 cols */}
          <div className="space-y-4 sm:space-y-5 lg:col-span-7">
            {/* Horizontal Day Strip with Availability Density Bars */}
            <div>
              <div className="mb-2.5 flex items-center justify-between">
                <span className="text-xs font-semibold tracking-wider text-fg-tertiary uppercase">
                  Select Day · Next 7 Business Days
                </span>
                <span className="text-xs text-fg-tertiary">
                  Density bar = open rep capacity
                </span>
              </div>

              <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-7 sm:overflow-visible sm:px-0 sm:pb-0">
                {AGENT_BOOKING_DAYS.map((day) => {
                  const selected = day.dateIso === activeDay.dateIso;
                  const barWidth = `${Math.round(day.density * 100)}%`;
                  return (
                    <button
                      key={day.dateIso}
                      type="button"
                      onClick={() => {
                        setSelectedDayIso(day.dateIso);
                        const firstSlot = day.slots[0];
                        if (firstSlot) {
                          handleSelectSlot(firstSlot.id, firstSlot.repIds);
                        }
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

                      {/* Availability Density Bar */}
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
                      {hoveredSlot.repIds.map((id) => getMemberById(id).name).join(" & ")}
                    </strong>
                  </span>
                </div>
              ) : (
                <span className="text-fg-secondary">
                  Hover any time slot to highlight that rep&apos;s other open slots across{" "}
                  <strong className="font-medium text-fg-primary">
                    {activeDay.weekday}, {activeDay.monthShort} {activeDay.dayNum}
                  </strong>
                  .
                </span>
              )}
              <span className="font-mono text-[11px] text-fg-tertiary tabular-nums">
                {visibleSlots.length} slots shown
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
                const slotReps = slot.repIds.map((id) => getMemberById(id));

                return (
                  <button
                    key={slot.id}
                    type="button"
                    onMouseEnter={() => setHoveredSlotId(slot.id)}
                    onMouseLeave={() => setHoveredSlotId(null)}
                    onFocus={() => setHoveredSlotId(slot.id)}
                    onBlur={() => setHoveredSlotId(null)}
                    onClick={() => handleSelectSlot(slot.id, slot.repIds)}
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
                          {slot.timeLabel}
                        </span>
                        <span className="font-mono text-xs text-fg-tertiary tabular-nums">
                          – {slot.endLabel}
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
                          colorId: r.avatarColor,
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
                        Confirmed &amp; synced
                      </Badge>
                      <h2 className="mt-2.5 text-lg font-semibold tracking-[-0.02em] text-fg-primary">
                        Meeting locked on rep calendar
                      </h2>
                      <p className="mt-1 text-xs text-fg-secondary">
                        Calendar invite with <code className="font-mono">.ics</code> attachment and portal room link sent to{" "}
                        <span className="font-medium text-fg-primary">
                          {bookedConfirmation.email}
                        </span>
                        .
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
                        <span className="text-fg-tertiary">Location</span>
                        <span className="inline-flex items-center gap-1 font-mono text-live">
                          <Video className="h-3 w-3" strokeWidth={1.5} />
                          /m/df-1010-stratos
                        </span>
                      </div>
                    </div>

                    <div className="mt-5 flex flex-col gap-2 sm:flex-row">
                      <Button
                        className="flex-1"
                        onClick={() => {
                          setBookedConfirmation(null);
                          setHoldSeconds(HOLD_DURATION_SEC);
                        }}
                      >
                        Book another slot
                      </Button>
                      <Button asChild variant="secondary" className="flex-1">
                        <Link href="/">Back to dashboard</Link>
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
                    {/* Selected Slot Header + 5-min Ring Countdown */}
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-4">
                      <div>
                        <span className="text-[11px] font-semibold tracking-wider text-fg-tertiary uppercase">
                          Selected Slot
                        </span>
                        <div className="mt-1 flex items-center gap-2 font-mono text-base font-semibold text-fg-primary tabular-nums">
                          <CalendarCheck2 className="h-4 w-4 text-accent" strokeWidth={1.75} />
                          <span>
                            {activeDay.weekday} {activeDay.dayNum} {activeDay.monthShort} ·{" "}
                            {selectedSlot ? selectedSlot.timeLabel : "Pick a slot"}
                          </span>
                        </div>
                      </div>

                      {selectedSlot && <RingCountdown secondsLeft={holdSeconds} />}
                    </div>

                    <form onSubmit={handleConfirmBooking} className="mt-4 space-y-3.5">
                      {/* Rep Assignment Choice */}
                      {selectedSlot && (
                        <div>
                          <label className="mb-1.5 block text-xs font-medium text-fg-secondary">
                            Assign sales rep ({campaign.assignmentMode})
                          </label>
                          <div className="flex flex-wrap gap-1.5">
                            {selectedSlot.repIds.map((repId) => {
                              const rep = getMemberById(repId);
                              const chosen = selectedRepId === rep.id;
                              return (
                                <button
                                  key={rep.id}
                                  type="button"
                                  onClick={() => setSelectedRepId(rep.id)}
                                  className={cn(
                                    "inline-flex items-center gap-2 rounded-control border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                                    chosen
                                      ? "border-accent bg-accent-soft text-fg-primary"
                                      : "border-border-subtle bg-muted/40 text-fg-secondary hover:border-border-default",
                                  )}
                                >
                                  <Avatar name={rep.name} colorId={rep.avatarColor} size="xs" />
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
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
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
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                          />
                        </div>
                      </div>

                      {isDuplicateProspect && (
                        <div className="flex items-start gap-2 rounded-control border border-warning-border bg-warning-soft p-2.5 text-xs text-warning">
                          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                          <span>
                            Duplicate check: this email already has an active booking in campaign{" "}
                            <strong className="font-mono">{campaign.code}</strong>.
                          </span>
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
                          value={notes}
                          onChange={(e) => setNotes(e.target.value)}
                          className="w-full resize-none rounded-control border border-border-default bg-surface px-3 py-2 text-sm text-fg-primary placeholder:text-fg-tertiary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
                        />
                      </div>

                      <Button
                        type="submit"
                        disabled={!selectedSlot}
                        loading={submitting}
                        loadingText="Locking calendar event…"
                        className="w-full"
                        size="lg"
                      >
                        Confirm booking &amp; send invites
                      </Button>

                      <div className="flex items-center justify-center gap-1.5 text-[11px] text-fg-tertiary">
                        <ShieldCheck className="h-3.5 w-3.5 text-success" strokeWidth={1.5} />
                        <span>Live free/busy re-verified on confirm · Zero double bookings</span>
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
