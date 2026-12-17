"use client";

import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { formatInTimeZone } from "date-fns-tz";
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CalendarPlus,
  Clock,
  Download,
  ExternalLink,
  Globe,
  MapPin,
  Moon,
  Phone,
  Shield,
  Sun,
  Video,
} from "lucide-react";
import { BrandWordmark } from "@/components/shell/brand-mark";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Combobox } from "@/components/ui/combobox";
import { CheckmarkDraw, EASE_OUT, PageTransition } from "@/components/motion/primitives";
import { useTheme } from "@/components/providers/theme-provider";
import { COMMON_TIMEZONES } from "@/lib/demo-data";
import { cn } from "@/lib/utils";
import type { CampaignColorId } from "@/lib/tokens";
import type { ComputedSlot } from "@/features/scheduling/lib/compute-slots";
import type { PublicMeetingBookingData } from "../server/public-booking-service";

const HOLD_SEC = 300;

const LOCATION_META = {
  GOOGLE_MEET: { label: "Google Meet", icon: Video },
  PHONE: { label: "Phone call", icon: Phone },
  IN_PERSON: { label: "In-person", icon: MapPin },
} as const;

function formatTime12Or24(time24: string, use12h: boolean): string {
  if (!use12h) return time24;
  const [hStr, mStr] = time24.split(":");
  const h = Number(hStr ?? 0);
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mStr} ${suffix}`;
}

interface ConfirmedPublicBooking {
  bookingId: string;
  startAt: string;
  endAt: string;
  hostName: string;
  meetingTypeName: string;
  locationSummary: string;
  roomUrl: string;
  manageUrl: string;
  emailDelivered?: boolean;
  googleCalendarUrl: string;
  outlookCalendarUrl: string;
  icsContent: string;
  icsFilename: string;
  postMessage: unknown;
}

export function PublicBookingExperience({
  initialData,
  embed = false,
  forcedTheme,
}: {
  initialData: PublicMeetingBookingData;
  embed?: boolean;
  forcedTheme?: "dark" | "light";
}) {
  const { theme, setTheme, toggleTheme } = useTheme();
  const [data, setData] = React.useState<PublicMeetingBookingData>(initialData);
  const [timezone, setTimezone] = React.useState<string>(initialData.viewerTimezone);
  const [format12h, setFormat12h] = React.useState(true);
  const [selectedDayIso, setSelectedDayIso] = React.useState<string>(
    initialData.days[0]?.dateIso ?? "",
  );
  const [selectedSlot, setSelectedSlot] = React.useState<ComputedSlot | null>(null);
  const [step, setStep] = React.useState<"pick" | "details" | "confirmed">("pick");
  const [loadingSlots, setLoadingSlots] = React.useState(false);

  // Visitor hold session ID (persisted for this tab)
  const holdSessionIdRef = React.useRef<string>("");
  const [holdSeconds, setHoldSeconds] = React.useState<number>(0);
  const [holding, setHolding] = React.useState(false);

  // Form state
  const [guestName, setGuestName] = React.useState("");
  const [guestEmail, setGuestEmail] = React.useState("");
  const [guestCompany, setGuestCompany] = React.useState("");
  const [guestNotes, setGuestNotes] = React.useState("");
  const [intakeAnswers, setIntakeAnswers] = React.useState<Record<string, string>>({});
  const [honeypot, setHoneypot] = React.useState("");
  const [turnstileToken, setTurnstileToken] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [confirmation, setConfirmation] = React.useState<ConfirmedPublicBooking | null>(null);

  // Apply embed forced theme if provided
  React.useEffect(() => {
    if (forcedTheme === "dark" || forcedTheme === "light") {
      setTheme(forcedTheme);
    }
  }, [forcedTheme, setTheme]);

  // Initialize hold session id + auto-detect visitor timezone
  const fetchSlotsForTimezone = React.useCallback(
    async (tz: string) => {
      setLoadingSlots(true);
      try {
        const qs = new URLSearchParams({ tz });
        if (holdSessionIdRef.current) {
          qs.set("holdSessionId", holdSessionIdRef.current);
        }
        const res = await fetch(
          `/api/public/meet/${encodeURIComponent(data.host.username)}/${encodeURIComponent(data.meetingType.slug)}/slots?${qs.toString()}`,
        );
        if (!res.ok) return;
        const fresh = (await res.json()) as PublicMeetingBookingData;
        setData(fresh);
        setSelectedDayIso((prev) =>
          fresh.days.some((d) => d.dateIso === prev) ? prev : (fresh.days[0]?.dateIso ?? ""),
        );
      } finally {
        setLoadingSlots(false);
      }
    },
    [data.host.username, data.meetingType.slug],
  );

  React.useEffect(() => {
    holdSessionIdRef.current =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `pub-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

    try {
      const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (detected && detected !== timezone) {
        setTimezone(detected);
        fetchSlotsForTimezone(detected);
      }
    } catch {
      // keep initial timezone
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Live 5-minute hold countdown timer
  React.useEffect(() => {
    if (holdSeconds <= 0) return;
    const id = window.setInterval(() => {
      setHoldSeconds((s) => (s > 1 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [holdSeconds]);

  // Optional Cloudflare Turnstile script injection only when site key is configured
  React.useEffect(() => {
    if (!data.turnstileSiteKey || step !== "details") return;
    const win = window as unknown as {
      __dfcTurnstileCallback?: (token: string) => void;
    };
    win.__dfcTurnstileCallback = (token: string) => setTurnstileToken(token);
    if (!document.getElementById("cf-turnstile-script")) {
      const s = document.createElement("script");
      s.id = "cf-turnstile-script";
      s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js";
      s.async = true;
      s.defer = true;
      document.head.appendChild(s);
    }
  }, [data.turnstileSiteKey, step]);

  const handleTimezoneChange = async (nextTz: string) => {
    setTimezone(nextTz);
    setSelectedSlot(null);
    await fetchSlotsForTimezone(nextTz);
  };

  const handleSelectAndHoldSlot = async (slot: ComputedSlot) => {
    setHolding(true);
    setErrorMsg(null);
    try {
      const res = await fetch(
        `/api/public/meet/${encodeURIComponent(data.host.username)}/${encodeURIComponent(data.meetingType.slug)}/holds`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            startUtc: slot.startUtc,
            endUtc: slot.endUtc,
            holdSessionId: holdSessionIdRef.current,
          }),
        },
      );
      const payload = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrorMsg(payload.error ?? "Slot is no longer available. Please choose another time.");
        await fetchSlotsForTimezone(timezone);
        return;
      }
      setSelectedSlot(slot);
      setHoldSeconds(HOLD_SEC);
      setStep("details");
    } finally {
      setHolding(false);
    }
  };

  const handleSubmitBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSlot) return;
    setSubmitting(true);
    setErrorMsg(null);

    try {
      const res = await fetch(
        `/api/public/meet/${encodeURIComponent(data.host.username)}/${encodeURIComponent(data.meetingType.slug)}/bookings`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            startUtc: selectedSlot.startUtc,
            endUtc: selectedSlot.endUtc,
            holdSessionId: holdSessionIdRef.current,
            guestName,
            guestEmail,
            company: guestCompany,
            notes: guestNotes,
            intakeAnswers,
            viewerTimezone: timezone,
            website: honeypot,
            turnstileToken: turnstileToken || undefined,
          }),
        },
      );

      const payload = (await res.json()) as {
        error?: string;
        booking?: ConfirmedPublicBooking;
      };

      if (!res.ok || !payload.booking) {
        setErrorMsg(payload.error ?? "Booking could not be completed. Please try another slot.");
        if (res.status === 409) {
          setStep("pick");
          setSelectedSlot(null);
          await fetchSlotsForTimezone(timezone);
        }
        return;
      }

      setConfirmation(payload.booking);
      setHoldSeconds(0);
      setStep("confirmed");

      // Notify parent window when embedded via iframe or popup widget
      if (typeof window !== "undefined" && window.parent && window.parent !== window) {
        try {
          window.parent.postMessage(payload.booking.postMessage, "*");
        } catch {
          // ignore cross-origin postMessage errors
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadIcs = () => {
    if (!confirmation) return;
    const blob = new Blob([confirmation.icsContent], {
      type: "text/calendar;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = confirmation.icsFilename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const tzOptions = React.useMemo(() => {
    const base: Array<{ value: string; label: string; hint?: string }> = COMMON_TIMEZONES.map((tz) => ({
      value: tz.value,
      label: tz.label,
    }));
    if (!base.some((o) => o.value === timezone)) {
      base.unshift({ value: timezone, label: timezone, hint: "Local" });
    }
    return base;
  }, [timezone]);

  const activeDay =
    data.days.find((d) => d.dateIso === selectedDayIso) ?? data.days[0];
  const loc = LOCATION_META[data.meetingType.locationType];
  const LocIcon = loc.icon;
  const holdMin = Math.floor(holdSeconds / 60);
  const holdSecRem = String(holdSeconds % 60).padStart(2, "0");

  return (
    <div
      className={cn(
        "flex flex-col bg-canvas text-fg-primary",
        embed ? "min-h-screen" : "hero-glow min-h-screen",
      )}
    >
      {/* Top chrome hidden in embed mode */}
      {!embed && (
        <header className="surface-glass-chrome sticky top-0 z-20 border-b border-border-default">
          <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between px-4 sm:px-6">
            <Link href={`/meet/${data.host.username}`} className="flex items-center gap-2">
              <BrandWordmark iconSize={24} />
            </Link>
            <div className="flex items-center gap-2">
              <Button asChild variant="ghost" size="sm" className="h-8 text-xs">
                <Link href={`/meet/${data.host.username}`}>All meeting types</Link>
              </Button>
              <Button
                variant="secondary"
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
      )}

      <main
        className={cn(
          "mx-auto flex w-full max-w-5xl flex-1 items-start",
          embed ? "p-3 sm:p-4" : "px-4 py-6 sm:px-6 sm:py-10",
        )}
      >
        <PageTransition className="w-full min-w-0">
          <div className="surface-card overflow-hidden rounded-card border border-border-subtle">
            <div className="grid grid-cols-1 md:grid-cols-[310px_minmax(0,1fr)]">
              {/* Left Column — Host & Meeting Type Info */}
              <div className="min-w-0 border-b border-border-subtle bg-subtle/40 p-5 sm:p-6 md:border-r md:border-b-0">
                <div className="flex items-center gap-3">
                  <Avatar
                    name={data.host.name}
                    colorId={((data.host.avatarColor % 12) || 1) as CampaignColorId}
                    size="md"
                    online
                  />
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-fg-primary">
                      {data.host.name}
                    </div>
                    <div className="truncate text-xs text-fg-tertiary">
                      {data.host.title ?? data.host.orgName}
                    </div>
                  </div>
                </div>

                <div className="mt-5">
                  <span
                    data-campaign={data.meetingType.colorId}
                    className="camp-pill inline-flex rounded-pill px-2.5 py-0.5 text-[11px] font-medium"
                  >
                    {data.host.orgName}
                  </span>
                  <h1 className="mt-2.5 text-xl font-semibold tracking-[-0.025em] text-fg-primary">
                    {data.meetingType.name}
                  </h1>
                  {data.meetingType.description && (
                    <p className="mt-2 text-xs leading-relaxed text-fg-secondary">
                      {data.meetingType.description}
                    </p>
                  )}
                </div>

                <div className="mt-5 space-y-2.5 border-t border-border-subtle pt-4 text-xs text-fg-secondary">
                  <div className="flex items-center gap-2.5">
                    <Clock className="h-4 w-4 shrink-0 text-accent" strokeWidth={1.5} />
                    <span>{data.meetingType.durationMin} minutes</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <LocIcon className="h-4 w-4 shrink-0 text-accent" strokeWidth={1.5} />
                    <span>{data.meetingType.locationDetails || loc.label}</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <Globe className="h-4 w-4 shrink-0 text-accent" strokeWidth={1.5} />
                    <span className="truncate">{timezone}</span>
                  </div>
                </div>

                {step === "details" && selectedSlot && (
                  <div className="mt-5 rounded-control border border-accent/40 bg-accent-soft/50 p-3 text-xs">
                    <div className="font-medium text-fg-primary">Selected slot</div>
                    <div className="mt-1 font-mono text-fg-secondary tabular-nums">
                      {formatInTimeZone(
                        new Date(selectedSlot.startUtc),
                        timezone,
                        "EEE, MMM d · h:mm a",
                      )}{" "}
                      –{" "}
                      {formatInTimeZone(
                        new Date(selectedSlot.endUtc),
                        timezone,
                        "h:mm a zzz",
                      )}
                    </div>
                    {holdSeconds > 0 && (
                      <div className="mt-1.5 text-[11px] font-medium text-accent tabular-nums">
                        Slot held for {holdMin}:{holdSecRem}
                      </div>
                    )}
                  </div>
                )}

                <div className="mt-6 flex items-center gap-1.5 text-[11px] text-fg-tertiary">
                  <Shield className="h-3.5 w-3.5 text-success" strokeWidth={1.5} />
                  <span>Instant confirmation · Free reschedule/cancel</span>
                </div>
              </div>

              {/* Right Column — Live Picker / Intake Form / Branded Confirmation */}
              <div className="min-w-0 p-5 sm:p-6">
                {errorMsg && (
                  <div
                    role="alert"
                    className="mb-4 flex items-start gap-2 rounded-control border border-danger-border bg-danger-soft px-3 py-2.5 text-xs text-danger"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <AnimatePresence mode="wait">
                  {/* STEP 1: LIVE SLOT PICKER */}
                  {step === "pick" && (
                    <motion.div
                      key="pick"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.18, ease: EASE_OUT }}
                      className="space-y-5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <h2 className="text-base font-semibold text-fg-primary">
                            Select a date &amp; time
                          </h2>
                          <p className="text-xs text-fg-tertiary">
                            Live availability synced in UTC and shown in your timezone.
                          </p>
                        </div>

                        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                          <div className="min-w-0 flex-1 sm:w-52 sm:flex-none">
                            <Combobox
                              ariaLabel="Select timezone"
                              value={timezone}
                              onChange={handleTimezoneChange}
                              options={tzOptions}
                              placeholder="Select timezone"
                            />
                          </div>

                          <div className="flex rounded-control border border-border-subtle bg-surface p-0.5 text-[11px]">
                            <button
                              type="button"
                              onClick={() => setFormat12h(true)}
                              className={cn(
                                "rounded-[5px] px-2 py-1 font-medium cursor-pointer",
                                format12h
                                  ? "bg-accent text-accent-foreground"
                                  : "text-fg-tertiary hover:text-fg-primary",
                              )}
                            >
                              12h
                            </button>
                            <button
                              type="button"
                              onClick={() => setFormat12h(false)}
                              className={cn(
                                "rounded-[5px] px-2 py-1 font-medium cursor-pointer",
                                !format12h
                                  ? "bg-accent text-accent-foreground"
                                  : "text-fg-tertiary hover:text-fg-primary",
                              )}
                            >
                              24h
                            </button>
                          </div>
                        </div>
                      </div>

                      {loadingSlots ? (
                        <div className="space-y-3">
                          <div className="h-16 animate-pulse rounded-control bg-subtle/60" />
                          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                            {Array.from({ length: 6 }).map((_, idx) => (
                              <div
                                key={idx}
                                className="h-10 animate-pulse rounded-control bg-subtle/60"
                              />
                            ))}
                          </div>
                        </div>
                      ) : data.days.length === 0 ? (
                        <div className="rounded-control border border-dashed border-border-default p-8 text-center text-xs text-fg-tertiary">
                          No open slots are available in the upcoming {data.meetingType.maxDaysAhead}-day window.
                        </div>
                      ) : (
                        <>
                          {/* Date Selector Strip */}
                          <div className="flex gap-2 overflow-x-auto pb-1">
                            {data.days.map((d) => {
                              const isSelected = d.dateIso === activeDay?.dateIso;
                              return (
                                <button
                                  key={d.dateIso}
                                  type="button"
                                  onClick={() => setSelectedDayIso(d.dateIso)}
                                  className={cn(
                                    "flex min-w-[74px] shrink-0 flex-col items-center rounded-control border px-3 py-2.5 transition-colors cursor-pointer",
                                    isSelected
                                      ? "border-accent bg-accent-soft text-fg-primary"
                                      : "border-border-subtle bg-surface/70 text-fg-secondary hover:border-border-strong",
                                  )}
                                >
                                  <span className="text-[11px] font-medium uppercase">
                                    {d.weekday}
                                  </span>
                                  <span className="mt-0.5 text-base font-semibold tabular-nums">
                                    {d.dayNum}
                                  </span>
                                  <span className="text-[10px] text-fg-tertiary">
                                    {d.monthShort} · {d.openSlotsCount}
                                  </span>
                                </button>
                              );
                            })}
                          </div>

                          {/* Open Time Slots Grid */}
                          {activeDay && (
                            <div className="space-y-2.5">
                              <div className="flex items-center justify-between text-xs text-fg-secondary">
                                <span className="font-medium text-fg-primary">
                                  {activeDay.weekday}, {activeDay.monthShort} {activeDay.dayNum}
                                </span>
                                <span className="tabular-nums text-fg-tertiary">
                                  {activeDay.openSlotsCount} open slots
                                </span>
                              </div>

                              <div className="grid max-h-[340px] grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3">
                                {activeDay.slots.map((slot) => (
                                  <button
                                    key={slot.id}
                                    type="button"
                                    disabled={holding}
                                    onClick={() => handleSelectAndHoldSlot(slot)}
                                    className="rounded-control border border-border-default bg-surface px-3 py-2.5 text-center text-xs font-medium text-fg-primary tabular-nums transition-all hover:border-accent hover:bg-accent-soft/60 disabled:opacity-50 cursor-pointer"
                                  >
                                    {formatTime12Or24(slot.viewerStartLabel, format12h)}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </>
                      )}
                    </motion.div>
                  )}

                  {/* STEP 2: DETAILS & CUSTOM INTAKE FORM */}
                  {step === "details" && selectedSlot && (
                    <motion.div
                      key="details"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.18, ease: EASE_OUT }}
                      className="space-y-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="gap-1.5 px-2 text-xs"
                          onClick={() => {
                            setStep("pick");
                            setErrorMsg(null);
                          }}
                        >
                          <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
                          Change time
                        </Button>
                        {holdSeconds > 0 ? (
                          <Badge variant="accent" className="font-mono text-[10px] tabular-nums">
                            Slot held · {holdMin}:{holdSecRem}
                          </Badge>
                        ) : (
                          <Badge variant="warning" className="text-[10px]">
                            Hold expired — re-verify slot on submit
                          </Badge>
                        )}
                      </div>

                      <h2 className="text-base font-semibold text-fg-primary">
                        Enter your details
                      </h2>

                      <form onSubmit={handleSubmitBooking} className="space-y-3.5">
                        {/* Off-screen honeypot field (invisible to humans, catches bots) */}
                        <div
                          aria-hidden="true"
                          className="pointer-events-none fixed -left-[9999px] h-0 w-0 overflow-hidden opacity-0"
                        >
                          <label htmlFor="dfc-website">Website</label>
                          <input
                            id="dfc-website"
                            name="website"
                            type="text"
                            tabIndex={-1}
                            autoComplete="off"
                            value={honeypot}
                            onChange={(e) => setHoneypot(e.target.value)}
                          />
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2">
                          <div className="space-y-1">
                            <label className="text-xs font-medium text-fg-secondary">
                              Full name *
                            </label>
                            <Input
                              required
                              value={guestName}
                              onChange={(e) => setGuestName(e.target.value)}
                              placeholder="Alex Rivera"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-xs font-medium text-fg-secondary">
                              Work email *
                            </label>
                            <Input
                              type="email"
                              required
                              value={guestEmail}
                              onChange={(e) => setGuestEmail(e.target.value)}
                              placeholder="alex@company.com"
                            />
                          </div>
                        </div>

                        <div className="space-y-1">
                          <label className="text-xs font-medium text-fg-secondary">
                            Company
                          </label>
                          <Input
                            value={guestCompany}
                            onChange={(e) => setGuestCompany(e.target.value)}
                            placeholder="Acme Corp"
                          />
                        </div>

                        {/* Dynamic Custom Intake Questions */}
                        {data.meetingType.intakeQuestions.map((q) => (
                          <div key={q.id} className="space-y-1">
                            <label className="text-xs font-medium text-fg-secondary">
                              {q.label} {q.required ? "*" : ""}
                            </label>
                            {q.type === "SELECT" && q.options && q.options.length > 0 ? (
                              <select
                                required={q.required}
                                value={intakeAnswers[q.label] ?? ""}
                                onChange={(e) =>
                                  setIntakeAnswers((prev) => ({
                                    ...prev,
                                    [q.label]: e.target.value,
                                  }))
                                }
                                className="h-9 w-full rounded-control border border-border-default bg-surface px-3 text-sm text-fg-primary focus:border-accent focus:outline-none"
                              >
                                <option value="">Select an option…</option>
                                {q.options.map((opt) => (
                                  <option key={opt} value={opt}>
                                    {opt}
                                  </option>
                                ))}
                              </select>
                            ) : q.type === "TEXTAREA" ? (
                              <textarea
                                rows={2}
                                required={q.required}
                                value={intakeAnswers[q.label] ?? ""}
                                onChange={(e) =>
                                  setIntakeAnswers((prev) => ({
                                    ...prev,
                                    [q.label]: e.target.value,
                                  }))
                                }
                                className="w-full rounded-control border border-border-default bg-surface px-3 py-2 text-sm text-fg-primary placeholder:text-fg-tertiary focus:border-accent focus:outline-none"
                              />
                            ) : (
                              <Input
                                type={
                                  q.type === "EMAIL"
                                    ? "email"
                                    : q.type === "PHONE"
                                      ? "tel"
                                      : "text"
                                }
                                required={q.required}
                                value={intakeAnswers[q.label] ?? ""}
                                onChange={(e) =>
                                  setIntakeAnswers((prev) => ({
                                    ...prev,
                                    [q.label]: e.target.value,
                                  }))
                                }
                              />
                            )}
                          </div>
                        ))}

                        <div className="space-y-1">
                          <label className="text-xs font-medium text-fg-secondary">
                            Additional notes
                          </label>
                          <textarea
                            rows={2}
                            value={guestNotes}
                            onChange={(e) => setGuestNotes(e.target.value)}
                            placeholder="Share anything that will help prepare for our meeting..."
                            className="w-full rounded-control border border-border-default bg-surface px-3 py-2 text-sm text-fg-primary placeholder:text-fg-tertiary focus:border-accent focus:outline-none"
                          />
                        </div>

                        {/* Cloudflare Turnstile (live widget when configured, dev bypass badge otherwise) */}
                        {data.turnstileSiteKey ? (
                          <div
                            className="cf-turnstile"
                            data-sitekey={data.turnstileSiteKey}
                            data-callback="__dfcTurnstileCallback"
                            data-theme={theme}
                          />
                        ) : (
                          <div className="flex items-center gap-2 rounded-control border border-border-subtle bg-subtle/40 px-3 py-2 text-[11px] text-fg-tertiary">
                            <Shield className="h-3.5 w-3.5 text-success" strokeWidth={1.5} />
                            <span>Protected by DemandFlow Connect spam &amp; rate-limit guard</span>
                          </div>
                        )}

                        <div className="flex justify-end pt-1">
                          <Button type="submit" loading={submitting} className="w-full sm:w-auto">
                            Confirm booking
                          </Button>
                        </div>
                      </form>
                    </motion.div>
                  )}

                  {/* STEP 3: BRANDED CONFIRMATION + ADD TO CALENDAR */}
                  {step === "confirmed" && confirmation && (
                    <motion.div
                      key="confirmed"
                      initial={{ opacity: 0, scale: 0.98 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ duration: 0.24, ease: EASE_OUT }}
                      className="space-y-5 py-2 text-center"
                    >
                      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-success-soft text-success">
                        <CheckmarkDraw className="h-6 w-6" />
                      </div>

                      <div>
                        <Badge variant="success">Booking Confirmed</Badge>
                        <h2 className="mt-2.5 text-xl font-semibold tracking-[-0.025em] text-fg-primary">
                          You&apos;re scheduled with {confirmation.hostName}
                        </h2>
                        {confirmation.emailDelivered ? (
                          <p className="mt-1 text-xs text-fg-secondary">
                            A confirmation email with a calendar invite (.ics) has been sent to{" "}
                            <span className="font-medium text-fg-primary">{guestEmail}</span>.
                          </p>
                        ) : (
                          <p className="mt-1 text-xs text-fg-secondary">
                            Your booking is confirmed. Email delivery is currently paused — please bookmark the video room link or add the calendar invite (.ics) below.
                          </p>
                        )}
                      </div>

                      <div className="mx-auto max-w-md rounded-control border border-border-subtle bg-surface/85 p-4 text-left text-xs space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-fg-tertiary">Meeting</span>
                          <span className="font-medium text-fg-primary">
                            {confirmation.meetingTypeName}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-fg-tertiary">When</span>
                          <span className="font-medium text-fg-primary tabular-nums">
                            {formatInTimeZone(
                              new Date(confirmation.startAt),
                              timezone,
                              "EEE, MMM d · h:mm a",
                            )}{" "}
                            –{" "}
                            {formatInTimeZone(
                              new Date(confirmation.endAt),
                              timezone,
                              "h:mm a zzz",
                            )}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-fg-tertiary">Location</span>
                          <span className="truncate font-medium text-fg-primary">
                            {confirmation.locationSummary}
                          </span>
                        </div>
                      </div>

                      {/* Join Video Room CTA */}
                      {confirmation.roomUrl && (
                        <div className="flex flex-wrap items-center justify-center gap-2">
                          <Button asChild size="sm" className="gap-1.5">
                            <a href={confirmation.roomUrl}>
                              <Video className="h-3.5 w-3.5" strokeWidth={1.75} />
                              Join meeting room
                            </a>
                          </Button>
                        </div>
                      )}

                      {/* Add to Calendar Buttons */}
                      <div className="space-y-2">
                        <div className="text-[11px] font-semibold tracking-wider text-fg-tertiary uppercase">
                          Add to calendar
                        </div>
                        <div className="flex flex-wrap items-center justify-center gap-2">
                          <Button asChild size="sm" variant="secondary" className="gap-1.5">
                            <a
                              href={confirmation.googleCalendarUrl}
                              target="_blank"
                              rel="noreferrer"
                            >
                              <CalendarPlus className="h-3.5 w-3.5 text-accent" strokeWidth={1.5} />
                              Google Calendar
                            </a>
                          </Button>
                          <Button asChild size="sm" variant="secondary" className="gap-1.5">
                            <a
                              href={confirmation.outlookCalendarUrl}
                              target="_blank"
                              rel="noreferrer"
                            >
                              <Calendar className="h-3.5 w-3.5 text-accent" strokeWidth={1.5} />
                              Outlook
                            </a>
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            className="gap-1.5"
                            onClick={handleDownloadIcs}
                          >
                            <Download className="h-3.5 w-3.5 text-accent" strokeWidth={1.5} />
                            Download .ics
                          </Button>
                        </div>
                      </div>

                      <div className="border-t border-border-subtle pt-4 text-xs">
                        <a
                          href={confirmation.manageUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-medium text-accent hover:underline"
                        >
                          Need to reschedule or cancel? Open manage link
                          <ExternalLink className="h-3 w-3" strokeWidth={1.5} />
                        </a>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
        </PageTransition>
      </main>

      {!embed && (
        <footer className="py-6 text-center text-[11px] text-fg-tertiary">
          DemandFlow Connect · One Platform. Every Meeting. Every Opportunity.
        </footer>
      )}
    </div>
  );
}
