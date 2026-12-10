"use client";

import * as React from "react";
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  Clock,
  Globe,
  Moon,
  Sun,
  User,
  Video,
  XCircle,
} from "lucide-react";
import { formatInTimeZone } from "date-fns-tz";
import { BrandWordmark } from "@/components/shell/brand-mark";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PageTransition } from "@/components/motion/primitives";
import { useTheme } from "@/components/providers/theme-provider";
import { cn } from "@/lib/utils";
import type { ComputedSlotDay } from "@/features/scheduling/lib/compute-slots";

export interface PublicManageBookingProps {
  token: string;
  initialIntent?: "reschedule" | "cancel";
  initialData: {
    booking: {
      id: string;
      status: string;
      startAt: string;
      endAt: string;
      prospectTimezone: string;
      cancellationReason: string | null;
      campaignCode: string;
      campaignName: string;
      clientName: string;
      colorId: number;
      hostName: string;
      hostTimezone: string;
      prospectName: string;
      roomUrl: string;
    };
    slots: {
      viewerTimezone: string;
      durationMin: number;
      days: ComputedSlotDay[];
    };
  };
}

export function PublicManageBookingView({
  token,
  initialIntent,
  initialData,
}: PublicManageBookingProps) {
  const { theme, toggleTheme } = useTheme();
  const [booking, setBooking] = React.useState(initialData.booking);
  const [days, setDays] = React.useState<ComputedSlotDay[]>(initialData.slots.days);
  const [viewerTz, setViewerTz] = React.useState(initialData.slots.viewerTimezone);
  const [mode, setMode] = React.useState<"overview" | "reschedule" | "cancel">(
    initialIntent === "reschedule"
      ? "reschedule"
      : initialIntent === "cancel"
        ? "cancel"
        : "overview",
  );
  const [selectedDayIso, setSelectedDayIso] = React.useState<string>(
    initialData.slots.days[0]?.dateIso ?? "",
  );
  const [selectedSlot, setSelectedSlot] = React.useState<{
    startUtc: string;
    endUtc: string;
    label: string;
  } | null>(null);
  const [reason, setReason] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [successMsg, setSuccessMsg] = React.useState<string | null>(null);

  React.useEffect(() => {
    try {
      const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (detected && detected !== viewerTz) {
        setViewerTz(detected);
        fetch(
          `/api/public/bookings/manage/${encodeURIComponent(token)}?tz=${encodeURIComponent(detected)}`,
        )
          .then((r) => (r.ok ? r.json() : null))
          .then((fresh) => {
            if (fresh?.ok && fresh.slots?.days) {
              setDays(fresh.slots.days);
              if (fresh.slots.days[0]?.dateIso) {
                setSelectedDayIso(fresh.slots.days[0].dateIso);
              }
            }
          })
          .catch(() => {});
      }
    } catch {
      // keep server timezone
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const canModify =
    booking.status === "CONFIRMED" || booking.status === "RESCHEDULED";

  const activeDay = days.find((d) => d.dateIso === selectedDayIso) ?? days[0];

  const startFormatted = formatInTimeZone(
    new Date(booking.startAt),
    viewerTz,
    "EEE, MMM d, yyyy · h:mm a",
  );
  const endFormatted = formatInTimeZone(new Date(booking.endAt), viewerTz, "h:mm a zzz");

  const handleReschedule = async () => {
    if (!selectedSlot) return;
    setBusy(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch(
        `/api/public/bookings/manage/${encodeURIComponent(token)}/reschedule`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            newStartUtc: selectedSlot.startUtc,
            newEndUtc: selectedSlot.endUtc,
            reason: reason.trim() || undefined,
          }),
        },
      );
      const data = (await res.json()) as {
        error?: string;
        startAt?: string;
        endAt?: string;
        status?: string;
      };
      if (!res.ok) {
        setErrorMsg(data.error ?? "Unable to reschedule to this slot.");
        return;
      }
      setBooking((prev) => ({
        ...prev,
        startAt: data.startAt ?? selectedSlot.startUtc,
        endAt: data.endAt ?? selectedSlot.endUtc,
        status: data.status ?? "CONFIRMED",
      }));
      setSelectedSlot(null);
      setReason("");
      setMode("overview");
      setSuccessMsg("Meeting rescheduled! An updated calendar invite has been sent.");
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async () => {
    setBusy(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch(
        `/api/public/bookings/manage/${encodeURIComponent(token)}/cancel`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reason: reason.trim() || undefined }),
        },
      );
      const data = (await res.json()) as { error?: string; status?: string };
      if (!res.ok) {
        setErrorMsg(data.error ?? "Unable to cancel booking.");
        return;
      }
      setBooking((prev) => ({
        ...prev,
        status: "CANCELLED",
        cancellationReason: reason.trim() || null,
      }));
      setMode("overview");
      setSuccessMsg("Booking cancelled. A cancellation notice has been emailed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="hero-glow flex min-h-screen flex-col bg-canvas text-fg-primary">
      <header className="surface-glass-chrome sticky top-0 z-20 border-b border-border-default">
        <div className="mx-auto flex h-14 w-full max-w-3xl items-center justify-between px-4 sm:px-6">
          <BrandWordmark iconSize={24} />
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
      </header>

      <main className="mx-auto flex w-full max-w-2xl flex-1 items-start px-4 py-8 sm:px-6">
        <PageTransition className="w-full space-y-5">
          <div className="surface-card rounded-card border border-border-subtle p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    data-campaign={booking.colorId}
                    className="camp-pill rounded-pill px-2 py-0.5 font-mono text-[11px] font-medium"
                  >
                    {booking.campaignCode}
                  </span>
                  <span className="text-xs text-fg-tertiary">{booking.clientName}</span>
                </div>
                <h1 className="mt-2 text-xl font-semibold tracking-[-0.025em] text-fg-primary">
                  {booking.campaignName}
                </h1>
              </div>

              <Badge
                variant={
                  booking.status === "CONFIRMED"
                    ? "success"
                    : booking.status === "CANCELLED"
                      ? "danger"
                      : "neutral"
                }
              >
                {booking.status}
              </Badge>
            </div>

            <div className="mt-5 grid gap-3 rounded-control border border-border-subtle bg-surface/80 p-4 text-sm sm:grid-cols-2">
              <div className="flex items-start gap-2.5">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-accent" strokeWidth={1.5} />
                <div>
                  <div className="text-xs text-fg-tertiary">Scheduled time</div>
                  <div className="mt-0.5 font-medium text-fg-primary tabular-nums">
                    {startFormatted} – {endFormatted}
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <User className="mt-0.5 h-4 w-4 shrink-0 text-accent" strokeWidth={1.5} />
                <div>
                  <div className="text-xs text-fg-tertiary">Participants</div>
                  <div className="mt-0.5 font-medium text-fg-primary">
                    {booking.prospectName} &amp; {booking.hostName}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 text-xs text-fg-tertiary sm:col-span-2">
                <Globe className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>Displayed in your timezone: {viewerTz}</span>
              </div>
            </div>

            {successMsg && (
              <div className="mt-4 flex items-center gap-2 rounded-control border border-success-border bg-success-soft px-3 py-2.5 text-xs text-success">
                <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                <span>{successMsg}</span>
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="mt-4 flex items-center gap-2 rounded-control border border-danger-border bg-danger-soft px-3 py-2.5 text-xs text-danger"
              >
                <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                <span>{errorMsg}</span>
              </div>
            )}

            {canModify ? (
              <div className="mt-5 flex flex-wrap gap-2">
                {booking.roomUrl && (
                  <Button asChild variant="primary" size="sm" className="gap-1.5">
                    <a href={booking.roomUrl}>
                      <Video className="h-3.5 w-3.5" strokeWidth={1.75} />
                      Join video room
                    </a>
                  </Button>
                )}
                <Button
                  variant={mode === "reschedule" ? "primary" : "secondary"}
                  size="sm"
                  className="gap-1.5"
                  onClick={() => {
                    setMode(mode === "reschedule" ? "overview" : "reschedule");
                    setErrorMsg(null);
                  }}
                >
                  <CalendarClock className="h-3.5 w-3.5" strokeWidth={1.5} />
                  Reschedule meeting
                </Button>
                <Button
                  variant={mode === "cancel" ? "destructive" : "ghost"}
                  size="sm"
                  className="gap-1.5"
                  onClick={() => {
                    setMode(mode === "cancel" ? "overview" : "cancel");
                    setErrorMsg(null);
                  }}
                >
                  <XCircle className="h-3.5 w-3.5" strokeWidth={1.5} />
                  Cancel booking
                </Button>
              </div>
            ) : (
              <div className="mt-5 rounded-control border border-border-subtle bg-subtle/40 px-3.5 py-2.5 text-xs text-fg-secondary">
                {booking.status === "CANCELLED"
                  ? `This booking was cancelled${booking.cancellationReason ? ` (${booking.cancellationReason})` : ""}.`
                  : `This booking is marked ${booking.status} and can no longer be modified.`}
              </div>
            )}

            {/* Reschedule Picker */}
            {canModify && mode === "reschedule" && (
              <div className="mt-6 space-y-4 border-t border-border-subtle pt-5">
                <div>
                  <h2 className="text-sm font-semibold text-fg-primary">
                    Choose a new slot with {booking.hostName}
                  </h2>
                  <p className="mt-0.5 text-xs text-fg-tertiary">
                    Live availability is re-checked before confirming your new time.
                  </p>
                </div>

                {days.length === 0 ? (
                  <p className="text-xs text-fg-tertiary">
                    No open slots found in the upcoming booking window.
                  </p>
                ) : (
                  <>
                    <div className="flex gap-2 overflow-x-auto pb-1">
                      {days.slice(0, 7).map((d) => (
                        <button
                          key={d.dateIso}
                          type="button"
                          onClick={() => {
                            setSelectedDayIso(d.dateIso);
                            setSelectedSlot(null);
                          }}
                          className={cn(
                            "shrink-0 rounded-control border px-3 py-2 text-center transition-colors cursor-pointer",
                            d.dateIso === activeDay?.dateIso
                              ? "border-accent bg-accent-soft text-fg-primary"
                              : "border-border-subtle bg-surface text-fg-secondary hover:border-border-strong",
                          )}
                        >
                          <div className="text-[11px] font-medium">{d.weekday}</div>
                          <div className="text-sm font-semibold tabular-nums">{d.dayNum}</div>
                          <div className="text-[10px] text-fg-tertiary">
                            {d.openSlotsCount} open
                          </div>
                        </button>
                      ))}
                    </div>

                    {activeDay && (
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                        {activeDay.slots.map((slot) => {
                          const isSelected = selectedSlot?.startUtc === slot.startUtc;
                          return (
                            <button
                              key={slot.id}
                              type="button"
                              onClick={() =>
                                setSelectedSlot({
                                  startUtc: slot.startUtc,
                                  endUtc: slot.endUtc,
                                  label: `${activeDay.weekday} ${activeDay.monthShort} ${activeDay.dayNum} · ${slot.viewerStartLabel}–${slot.viewerEndLabel}`,
                                })
                              }
                              className={cn(
                                "rounded-control border px-3 py-2 text-xs font-medium tabular-nums transition-colors cursor-pointer",
                                isSelected
                                  ? "border-accent bg-accent text-accent-foreground"
                                  : "border-border-subtle bg-surface text-fg-primary hover:border-border-strong",
                              )}
                            >
                              {slot.viewerStartLabel} – {slot.viewerEndLabel}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    <div className="space-y-2">
                      <label className="text-xs font-medium text-fg-secondary">
                        Optional note for {booking.hostName}
                      </label>
                      <textarea
                        rows={2}
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        placeholder="e.g., Moving to fit my afternoon schedule"
                        className="surface-neu-inset w-full rounded-control border border-border-subtle px-3 py-2 text-sm text-fg-primary placeholder:text-fg-tertiary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
                      />
                    </div>

                    <div className="flex justify-end gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setMode("overview")}
                      >
                        Back
                      </Button>
                      <Button
                        size="sm"
                        disabled={!selectedSlot}
                        loading={busy}
                        onClick={handleReschedule}
                      >
                        Confirm new time
                      </Button>
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Cancel Confirmation */}
            {canModify && mode === "cancel" && (
              <div className="mt-6 space-y-3 border-t border-border-subtle pt-5">
                <h2 className="text-sm font-semibold text-fg-primary">
                  Cancel this meeting?
                </h2>
                <p className="text-xs text-fg-secondary">
                  Both you and {booking.hostName} will receive a cancellation notice and calendar update.
                </p>
                <textarea
                  rows={2}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Optional cancellation reason..."
                  className="surface-neu-inset w-full rounded-control border border-border-subtle px-3 py-2 text-sm text-fg-primary placeholder:text-fg-tertiary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
                />
                <div className="flex justify-end gap-2">
                  <Button variant="ghost" size="sm" onClick={() => setMode("overview")}>
                    Keep meeting
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    loading={busy}
                    onClick={handleCancel}
                  >
                    Confirm cancellation
                  </Button>
                </div>
              </div>
            )}
          </div>
        </PageTransition>
      </main>

      <footer className="py-5 text-center text-[11px] text-fg-tertiary">
        DemandFlow Connect · One Platform. Every Meeting. Every Opportunity.
      </footer>
    </div>
  );
}
