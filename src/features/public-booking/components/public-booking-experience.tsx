"use client";

import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Globe,
  Moon,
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
import { COMMON_TIMEZONES, TEAM_MEMBERS } from "@/lib/demo-data";
import { cn } from "@/lib/utils";

const DECEMBER_DAYS = [
  { day: 1, avail: false }, { day: 2, avail: false }, { day: 3, avail: false },
  { day: 4, avail: false }, { day: 5, avail: false }, { day: 6, avail: false },
  { day: 7, avail: false }, { day: 8, avail: true },  { day: 9, avail: true },
  { day: 10, avail: true }, { day: 11, avail: true }, { day: 12, avail: false },
  { day: 13, avail: false }, { day: 14, avail: true }, { day: 15, avail: true },
  { day: 16, avail: true }, { day: 17, avail: true }, { day: 18, avail: true },
  { day: 19, avail: false }, { day: 20, avail: false }, { day: 21, avail: true },
  { day: 22, avail: true }, { day: 23, avail: true }, { day: 24, avail: false },
  { day: 25, avail: false }, { day: 26, avail: false }, { day: 27, avail: false },
  { day: 28, avail: true }, { day: 29, avail: true }, { day: 30, avail: true },
  { day: 31, avail: false },
];

const PUBLIC_SLOTS_24H = [
  "09:30",
  "10:15",
  "11:00",
  "13:30",
  "14:15",
  "15:00",
  "16:30",
  "17:15",
];

function formatSlotTime(time24: string, format12h: boolean): string {
  if (!format12h) return time24;
  const [hStr, mStr] = time24.split(":");
  const h = Number(hStr ?? 0);
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mStr} ${suffix}`;
}

export function PublicBookingExperience({
  username,
  meetingType,
}: {
  username: string;
  meetingType: string;
}) {
  const { theme, toggleTheme } = useTheme();
  const host = TEAM_MEMBERS[0]!; // Arjun Mehta

  const [timezone, setTimezone] = React.useState("Asia/Kolkata");
  const [format12h, setFormat12h] = React.useState(true);
  const [selectedDay, setSelectedDay] = React.useState(10);
  const [selectedSlot, setSelectedSlot] = React.useState<string | null>("10:15");
  const [step, setStep] = React.useState<"pick" | "details" | "confirmed">("pick");

  // Guest form state
  const [guestName, setGuestName] = React.useState("");
  const [guestEmail, setGuestEmail] = React.useState("");
  const [guestCompany, setGuestCompany] = React.useState("");
  const [guestNote, setGuestNote] = React.useState("");

  // Auto-detect guest browser timezone on mount
  React.useEffect(() => {
    try {
      const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (detected) {
        setTimezone(detected);
      }
    } catch {
      // keep default
    }
  }, []);

  const tzOptions = React.useMemo(() => {
    const exists = COMMON_TIMEZONES.some((tz) => tz.value === timezone);
    if (exists) return COMMON_TIMEZONES;
    return [{ value: timezone, label: `${timezone} (Auto-detected)` }, ...COMMON_TIMEZONES];
  }, [timezone]);

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    setStep("confirmed");
  };

  return (
    <div className="hero-glow flex min-h-screen flex-col bg-canvas text-fg-primary">
      {/* Minimal Guest Top Bar */}
      <header className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between px-4 sm:px-6">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-xs font-medium text-fg-secondary transition-colors hover:text-fg-primary"
        >
          <BrandWordmark iconSize={24} />
          <span className="hidden text-fg-tertiary sm:inline">· TaRaj Global</span>
        </Link>

        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="sm" className="h-8 text-xs">
            <Link href="/">Workspace</Link>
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
      </header>

      {/* Main Split Booking Card */}
      <main className="mx-auto flex w-full max-w-5xl flex-1 items-start justify-center px-4 py-4 sm:items-center sm:px-6 sm:py-8">
        <PageTransition className="w-full">
          <div className="surface-card overflow-hidden rounded-card border border-border-default">
            <div className="grid grid-cols-1 lg:grid-cols-12">
              {/* LEFT: Host Card & Brand Identity */}
              <div className="flex flex-col justify-between border-b border-border-subtle bg-muted/35 p-6 lg:col-span-4 lg:border-r lg:border-b-0">
                <div>
                  <div className="flex items-center gap-3">
                    <Avatar name={host.name} colorId={host.avatarColor} size="lg" online />
                    <div>
                      <div className="text-sm font-semibold text-fg-primary">{host.name}</div>
                      <div className="text-xs text-fg-secondary">{host.title}</div>
                    </div>
                  </div>

                  <div className="mt-5">
                    <Badge
                      variant="accent"
                      title={`/${username}/${meetingType}`}
                      className="text-[11px]"
                    >
                      Discovery · 30m
                    </Badge>
                    <h1 className="mt-2.5 text-xl font-semibold tracking-[-0.025em] text-fg-primary">
                      Product Discovery &amp; Architecture Call
                    </h1>
                    <p className="mt-2 text-xs leading-relaxed text-fg-secondary">
                      A focused 30-minute walkthrough covering your team&apos;s scheduling workflow,
                      Google Calendar integration, and live AI meeting minutes.
                    </p>
                  </div>

                  <div className="mt-5 space-y-2.5 border-t border-border-subtle pt-4 text-xs text-fg-secondary">
                    <div className="flex items-center gap-2.5">
                      <Clock className="h-4 w-4 shrink-0 text-fg-tertiary" strokeWidth={1.5} />
                      <span className="font-mono tabular-nums">30 minutes</span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <Video className="h-4 w-4 shrink-0 text-live" strokeWidth={1.5} />
                      <span>DemandFlow Connect Room · Lobby enabled</span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <Globe className="h-4 w-4 shrink-0 text-fg-tertiary" strokeWidth={1.5} />
                      <span className="truncate font-mono text-[11px]">{timezone}</span>
                    </div>
                  </div>
                </div>

                <div className="mt-6 flex items-center gap-2 rounded-control border border-border-subtle bg-surface/80 px-3 py-2 text-[11px] text-fg-tertiary">
                  <Shield className="h-3.5 w-3.5 shrink-0 text-success" strokeWidth={1.5} />
                  <span>
                    Instant confirmation with <code className="font-mono">.ics</code> invite &amp; self-serve reschedule
                  </span>
                </div>
              </div>

              {/* RIGHT: Calendar + Time Slots OR Guest Form OR Confirmed */}
              <div className="p-6 lg:col-span-8">
                <AnimatePresence mode="wait">
                  {step === "pick" && (
                    <motion.div
                      key="pick"
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.18, ease: EASE_OUT }}
                      className="grid grid-cols-1 gap-6 md:grid-cols-12"
                    >
                      {/* Month Calendar */}
                      <div className="md:col-span-7">
                        <div className="mb-4 flex items-center justify-between">
                          <h2 className="text-sm font-semibold tracking-tight text-fg-primary">
                            December 2026
                          </h2>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              aria-label="Previous month"
                              className="flex h-7 w-7 items-center justify-center rounded-control border border-border-subtle text-fg-tertiary hover:bg-subtle hover:text-fg-primary cursor-pointer"
                            >
                              <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
                            </button>
                            <button
                              type="button"
                              aria-label="Next month"
                              className="flex h-7 w-7 items-center justify-center rounded-control border border-border-subtle text-fg-tertiary hover:bg-subtle hover:text-fg-primary cursor-pointer"
                            >
                              <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-fg-tertiary">
                          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((wd) => (
                            <span key={wd} className="pb-2">
                              {wd}
                            </span>
                          ))}
                          {/* Dec 1, 2026 starts on Tuesday -> 2 blank offset cells */}
                          <span />
                          <span />
                          {DECEMBER_DAYS.map((item) => {
                            const selected = selectedDay === item.day;
                            return (
                              <button
                                key={item.day}
                                type="button"
                                disabled={!item.avail}
                                onClick={() => setSelectedDay(item.day)}
                                className={cn(
                                  "relative flex h-10 flex-col items-center justify-center rounded-control font-mono text-xs tabular-nums transition-all duration-150",
                                  selected
                                    ? "bg-accent font-semibold text-accent-foreground shadow-[0_0_16px_-4px_var(--accent-glow)] cursor-pointer"
                                    : item.avail
                                      ? "bg-subtle/60 font-medium text-fg-primary hover:border hover:border-accent/50 hover:bg-accent-soft cursor-pointer"
                                      : "cursor-not-allowed text-fg-disabled",
                                )}
                              >
                                <span>{item.day}</span>
                                {item.avail && !selected && (
                                  <span
                                    aria-hidden="true"
                                    className="mt-0.5 h-1 w-1 rounded-full bg-accent/70"
                                  />
                                )}
                              </button>
                            );
                          })}
                        </div>

                        {/* Auto-detected Timezone Selector */}
                        <div className="mt-5">
                          <label className="mb-1.5 block text-[11px] font-medium text-fg-tertiary">
                            Time zone (auto-detected)
                          </label>
                          <Combobox
                            value={timezone}
                            onChange={setTimezone}
                            options={tzOptions}
                            searchPlaceholder="Search time zone…"
                            leadingIcon={<Globe className="h-3.5 w-3.5" strokeWidth={1.5} />}
                          />
                        </div>
                      </div>

                      {/* Time Slots Column */}
                      <div className="flex flex-col border-t border-border-subtle pt-5 md:col-span-5 md:border-t-0 md:border-l md:pt-0 md:pl-5">
                        <div className="mb-3 flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-fg-primary">
                            Thu, Dec {selectedDay}
                          </span>
                          <div className="inline-flex rounded-control border border-border-subtle bg-muted p-0.5 text-[10px]">
                            <button
                              type="button"
                              onClick={() => setFormat12h(true)}
                              className={cn(
                                "rounded-[5px] px-2 py-0.5 font-mono transition-colors cursor-pointer",
                                format12h ? "bg-surface text-fg-primary" : "text-fg-tertiary",
                              )}
                            >
                              12h
                            </button>
                            <button
                              type="button"
                              onClick={() => setFormat12h(false)}
                              className={cn(
                                "rounded-[5px] px-2 py-0.5 font-mono transition-colors cursor-pointer",
                                !format12h ? "bg-surface text-fg-primary" : "text-fg-tertiary",
                              )}
                            >
                              24h
                            </button>
                          </div>
                        </div>

                        <div className="no-scrollbar slot-fade-mask flex-1 space-y-2 overflow-y-auto pb-8 md:max-h-[300px]">
                          {PUBLIC_SLOTS_24H.map((slot) => {
                            const active = selectedSlot === slot;
                            return (
                              <div key={slot} className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setSelectedSlot(slot)}
                                  className={cn(
                                    "flex h-10 flex-1 items-center justify-center rounded-control border font-mono text-xs font-medium tabular-nums transition-all duration-150 active:scale-[0.98] cursor-pointer",
                                    active
                                      ? "border-accent bg-accent-soft text-accent"
                                      : "border-border-default bg-surface text-fg-primary hover:border-accent/60 hover:bg-subtle/60",
                                  )}
                                >
                                  {formatSlotTime(slot, format12h)}
                                </button>
                                {active && (
                                  <Button
                                    size="sm"
                                    className="h-10 px-3.5 text-xs"
                                    onClick={() => setStep("details")}
                                  >
                                    Next
                                  </Button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {step === "details" && (
                    <motion.form
                      key="details"
                      onSubmit={handleConfirm}
                      initial={{ opacity: 0, x: 10 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -10 }}
                      transition={{ duration: 0.2, ease: EASE_OUT }}
                      className="space-y-4"
                    >
                      <div className="flex items-center justify-between border-b border-border-subtle pb-3">
                        <div>
                          <h2 className="text-sm font-semibold text-fg-primary">
                            Enter your details
                          </h2>
                          <p className="mt-0.5 font-mono text-xs text-accent tabular-nums">
                            Thu, Dec {selectedDay}, 2026 ·{" "}
                            {formatSlotTime(selectedSlot ?? "10:15", format12h)} ({timezone})
                          </p>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setStep("pick")}
                          className="gap-1 text-xs"
                        >
                          <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
                          Change time
                        </Button>
                      </div>

                      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                        <div>
                          <label
                            htmlFor="guest-name"
                            className="mb-1.5 block text-xs font-medium text-fg-secondary"
                          >
                            Your name *
                          </label>
                          <Input
                            id="guest-name"
                            required
                            placeholder="Jordan Taylor"
                            value={guestName}
                            onChange={(e) => setGuestName(e.target.value)}
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="guest-email"
                            className="mb-1.5 block text-xs font-medium text-fg-secondary"
                          >
                            Work email *
                          </label>
                          <Input
                            id="guest-email"
                            type="email"
                            required
                            placeholder="jordan@company.com"
                            value={guestEmail}
                            onChange={(e) => setGuestEmail(e.target.value)}
                          />
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="guest-company"
                          className="mb-1.5 block text-xs font-medium text-fg-secondary"
                        >
                          Company
                        </label>
                        <Input
                          id="guest-company"
                          placeholder="Acme Corp"
                          value={guestCompany}
                          onChange={(e) => setGuestCompany(e.target.value)}
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="guest-note"
                          className="mb-1.5 block text-xs font-medium text-fg-secondary"
                        >
                          Anything you&apos;d like Arjun to prepare?
                        </label>
                        <textarea
                          id="guest-note"
                          rows={3}
                          placeholder="Team size, calendar stack, or goals…"
                          value={guestNote}
                          onChange={(e) => setGuestNote(e.target.value)}
                          className="w-full resize-none rounded-control border border-border-default bg-surface px-3 py-2 text-sm text-fg-primary placeholder:text-fg-tertiary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
                        />
                      </div>

                      <div className="flex items-center justify-end gap-2 pt-2">
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={() => setStep("pick")}
                        >
                          Back
                        </Button>
                        <Button type="submit">Confirm meeting</Button>
                      </div>
                    </motion.form>
                  )}

                  {step === "confirmed" && (
                    <motion.div
                      key="confirmed"
                      initial={{ opacity: 0, scale: 0.98 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ duration: 0.24, ease: EASE_OUT }}
                      className="flex flex-col items-center py-6 text-center"
                    >
                      <CheckmarkDraw size={56} />
                      <h2 className="mt-3 text-lg font-semibold tracking-[-0.02em] text-fg-primary">
                        You&apos;re booked with {host.name}
                      </h2>
                      <p className="mt-1 max-w-md text-xs text-fg-secondary">
                        A calendar invitation and private DemandFlow Connect Room link have been
                        emailed to{" "}
                        <span className="font-medium text-fg-primary">
                          {guestEmail || "your inbox"}
                        </span>
                        .
                      </p>

                      <div className="mt-5 w-full max-w-md space-y-2 rounded-control border border-border-subtle bg-muted/50 p-4 text-left text-xs">
                        <div className="flex items-center justify-between">
                          <span className="text-fg-tertiary">When</span>
                          <span className="font-mono font-medium text-fg-primary tabular-nums">
                            Thu, Dec {selectedDay} ·{" "}
                            {formatSlotTime(selectedSlot ?? "10:15", format12h)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-fg-tertiary">Time zone</span>
                          <span className="font-mono text-fg-secondary">{timezone}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-fg-tertiary">Guest</span>
                          <span className="text-fg-primary">
                            {guestName || "Guest"}
                            {guestCompany ? ` · ${guestCompany}` : ""}
                          </span>
                        </div>
                      </div>

                      <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                        <Button variant="secondary" size="sm" className="gap-1.5">
                          <Calendar className="h-3.5 w-3.5" strokeWidth={1.5} />
                          Add to Google Calendar
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="gap-1.5"
                          onClick={() => setStep("pick")}
                        >
                          <Check className="h-3.5 w-3.5" strokeWidth={1.5} />
                          Book another time
                        </Button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
        </PageTransition>
      </main>

      <footer className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-center gap-x-2 gap-y-1 px-4 pb-6 text-center text-[11px] text-fg-tertiary sm:px-6">
        <span className="font-medium text-fg-secondary">DemandFlow Connect</span>
        <span aria-hidden="true">·</span>
        <span>One Platform. Every Meeting. Every Opportunity.</span>
      </footer>
    </div>
  );
}
