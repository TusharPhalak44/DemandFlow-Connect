"use client";

import * as React from "react";
import {
  addDays,
  addMonths,
  addWeeks,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subDays,
  subMonths,
  subWeeks,
} from "date-fns";
import { formatInTimeZone } from "date-fns-tz";
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Filter,
  RefreshCw,
  RotateCcw,
} from "lucide-react";
import { PageTransition } from "@/components/motion/primitives";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { AnimatedTabs } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import type { CampaignColorId } from "@/lib/tokens";
import { BookingDetailSheet } from "@/features/bookings/components/booking-detail-sheet";
import type {
  CalendarBookingItem,
  MasterCalendarResponse,
} from "../server/calendar-bookings-service";

type CalendarViewMode = "day" | "week" | "month";

const HOURS = Array.from({ length: 15 }, (_, i) => i + 8); // 08:00 .. 22:00

function getRangeForView(anchor: Date, view: CalendarViewMode): {
  fromUtc: Date;
  toUtc: Date;
  title: string;
} {
  if (view === "day") {
    const start = subDays(anchor, 1);
    const end = addDays(anchor, 2);
    return {
      fromUtc: start,
      toUtc: end,
      title: format(anchor, "EEEE, MMM d, yyyy"),
    };
  }
  if (view === "week") {
    const ws = startOfWeek(anchor, { weekStartsOn: 1 });
    const we = endOfWeek(anchor, { weekStartsOn: 1 });
    return {
      fromUtc: subDays(ws, 1),
      toUtc: addDays(we, 2),
      title: `${format(ws, "MMM d")} – ${format(we, "MMM d, yyyy")}`,
    };
  }
  const ms = startOfWeek(startOfMonth(anchor), { weekStartsOn: 1 });
  const me = endOfWeek(endOfMonth(anchor), { weekStartsOn: 1 });
  return {
    fromUtc: subDays(ms, 1),
    toUtc: addDays(me, 2),
    title: format(anchor, "MMMM yyyy"),
  };
}

export function MasterCalendar({ initialData }: { initialData: MasterCalendarResponse }) {
  const [data, setData] = React.useState<MasterCalendarResponse>(initialData);
  const [view, setView] = React.useState<CalendarViewMode>("week");
  const [anchorDate, setAnchorDate] = React.useState<Date>(() => new Date());
  const [clientId, setClientId] = React.useState<string>("ALL");
  const [campaignId, setCampaignId] = React.useState<string>("ALL");
  const [repId, setRepId] = React.useState<string>("ALL");
  const [status, setStatus] = React.useState<string>("ALL");
  const [loading, setLoading] = React.useState(false);
  const [selectedBookingId, setSelectedBookingId] = React.useState<string | null>(null);

  const tz = data.actor.timezone || "Asia/Kolkata";
  const [nowClock, setNowClock] = React.useState<{
    todayIso: string;
    hour: number;
    minute: number;
  }>(() => ({
    todayIso: formatInTimeZone(new Date(), tz, "yyyy-MM-dd"),
    hour: -1,
    minute: 0,
  }));

  React.useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setNowClock({
        todayIso: formatInTimeZone(now, tz, "yyyy-MM-dd"),
        hour: Number(formatInTimeZone(now, tz, "H")),
        minute: Number(formatInTimeZone(now, tz, "m")),
      });
    };
    updateClock();
    const id = window.setInterval(updateClock, 60_000);
    return () => window.clearInterval(id);
  }, [tz]);

  const todayIso = nowClock.todayIso;
  const nowHour = nowClock.hour;
  const nowMinute = nowClock.minute;

  const range = React.useMemo(
    () => getRangeForView(anchorDate, view),
    [anchorDate, view],
  );

  const fetchBookings = React.useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        from: range.fromUtc.toISOString(),
        to: range.toUtc.toISOString(),
      });
      if (clientId !== "ALL") qs.set("clientId", clientId);
      if (campaignId !== "ALL") qs.set("campaignId", campaignId);
      if (repId !== "ALL") qs.set("repId", repId);
      if (status !== "ALL") qs.set("status", status);

      const res = await fetch(`/api/calendar/bookings?${qs.toString()}`);
      if (!res.ok) return;
      const next = (await res.json()) as MasterCalendarResponse;
      setData(next);
    } finally {
      setLoading(false);
    }
  }, [range.fromUtc, range.toUtc, clientId, campaignId, repId, status]);

  const didMount = React.useRef(false);
  React.useEffect(() => {
    if (!didMount.current) {
      didMount.current = true;
      return;
    }
    fetchBookings();
  }, [fetchBookings]);

  const navigate = (dir: -1 | 0 | 1) => {
    if (dir === 0) {
      setAnchorDate(new Date());
      return;
    }
    setAnchorDate((prev) => {
      if (view === "day") return dir > 0 ? addDays(prev, 1) : subDays(prev, 1);
      if (view === "week") return dir > 0 ? addWeeks(prev, 1) : subWeeks(prev, 1);
      return dir > 0 ? addMonths(prev, 1) : subMonths(prev, 1);
    });
  };

  const resetFilters = () => {
    setClientId("ALL");
    setCampaignId("ALL");
    setRepId("ALL");
    setStatus("ALL");
  };

  const hasActiveFilters =
    clientId !== "ALL" || campaignId !== "ALL" || repId !== "ALL" || status !== "ALL";

  const filteredCampaignOptions = React.useMemo(() => {
    if (clientId === "ALL") return data.filters.campaigns;
    return data.filters.campaigns.filter((c) => c.clientId === clientId);
  }, [data.filters.campaigns, clientId]);

  // Index bookings by local viewer date (yyyy-MM-dd)
  const bookingsByDay = React.useMemo(() => {
    const map = new Map<string, CalendarBookingItem[]>();
    for (const b of data.bookings) {
      const key = formatInTimeZone(new Date(b.startAt), tz, "yyyy-MM-dd");
      const list = map.get(key) ?? [];
      list.push(b);
      map.set(key, list);
    }
    return map;
  }, [data.bookings, tz]);

  const weekDays = React.useMemo(() => {
    const ws = startOfWeek(anchorDate, { weekStartsOn: 1 });
    return Array.from({ length: 7 }, (_, i) => addDays(ws, i));
  }, [anchorDate]);

  const monthDays = React.useMemo(() => {
    const start = startOfWeek(startOfMonth(anchorDate), { weekStartsOn: 1 });
    const end = endOfWeek(endOfMonth(anchorDate), { weekStartsOn: 1 });
    const out: Date[] = [];
    let cur = start;
    while (cur <= end) {
      out.push(cur);
      cur = addDays(cur, 1);
    }
    return out;
  }, [anchorDate]);

  const roleScopeLabel =
    data.actor.role === "CAMPAIGN_MANAGER"
      ? "Manager scope · showing your managed clients only"
      : data.actor.role === "REP"
        ? "Rep scope · showing meetings you host"
        : data.actor.role === "AGENT"
          ? "Agent scope · showing your assigned campaigns"
          : data.actor.role === "CLIENT_VIEWER"
            ? "Client Viewer · read-only calendar"
            : "Admin scope · all TaRaj Global campaigns";

  const nowLineOffsetPx =
    nowHour >= 8 && nowHour <= 22
      ? (nowHour - 8) * 60 + nowMinute
      : null;

  const renderBookingPill = (b: CalendarBookingItem, compact = false) => {
    const startLabel = formatInTimeZone(new Date(b.startAt), tz, "HH:mm");
    const endLabel = formatInTimeZone(new Date(b.endAt), tz, "HH:mm");
    const isCancelled = b.status === "CANCELLED";
    const isNoShow = b.status === "NO_SHOW";

    return (
      <button
        key={b.id}
        type="button"
        onClick={() => setSelectedBookingId(b.id)}
        data-campaign={b.campaignColorId}
        className={cn(
          "camp-border-l camp-pill group w-full rounded-[6px] text-left transition-all hover:brightness-110 cursor-pointer",
          compact ? "px-1.5 py-0.5 text-[11px]" : "px-2 py-1.5 text-xs",
          isCancelled && "opacity-55 line-through",
          isNoShow && "opacity-75",
        )}
      >
        <div className="flex items-center justify-between gap-1">
          <span className="truncate font-mono text-[10px] font-semibold tabular-nums">
            {startLabel}
            {!compact && `–${endLabel}`} · {b.campaignCode}
          </span>
          {b.status === "COMPLETED" && (
            <span className="shrink-0 text-[9px] font-semibold uppercase opacity-80">
              Done
            </span>
          )}
          {b.status === "NO_SHOW" && (
            <span className="shrink-0 text-[9px] font-semibold uppercase opacity-80">
              No-show
            </span>
          )}
        </div>
        <div className="truncate font-medium">{b.prospectName}</div>
        {!compact && (
          <div className="mt-0.5 flex items-center gap-1.5 text-[10px] opacity-85">
            <Avatar
              name={b.hostName}
              colorId={((b.hostAvatarColor % 12) || 1) as CampaignColorId}
              size="xs"
            />
            <span className="truncate">{b.hostName}</span>
          </div>
        )}
      </button>
    );
  };

  return (
    <PageTransition className="mx-auto max-w-[1440px] space-y-5 px-4 py-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="accent">Master Calendar</Badge>
            <span className="text-xs text-fg-tertiary">{roleScopeLabel}</span>
          </div>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-[-0.025em] text-fg-primary">
            Master Campaign Calendar
          </h1>
          <p className="mt-0.5 text-sm text-fg-secondary">
            Colour-coded bookings across clients, campaigns, and reps. Click any meeting to reschedule, cancel, or mark outcome.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant="code" className="text-[11px]">
            {tz}
          </Badge>
          <Badge variant="neutral" className="tabular-nums text-[11px]">
            {data.bookings.length} in view
          </Badge>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Refresh calendar"
            onClick={fetchBookings}
          >
            <RefreshCw
              className={cn("h-4 w-4", loading && "animate-spin")}
              strokeWidth={1.5}
            />
          </Button>
        </div>
      </div>

      {/* View Switcher + Date Navigation + Filters */}
      <div className="surface-card flex flex-col gap-3 rounded-card border border-border-subtle p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="surface-neu-inset flex items-center rounded-control border border-border-subtle p-0.5">
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Previous range"
                onClick={() => navigate(-1)}
              >
                <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 px-2.5 text-xs"
                onClick={() => navigate(0)}
              >
                Today
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Next range"
                onClick={() => navigate(1)}
              >
                <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
              </Button>
            </div>

            <div className="flex items-center gap-2 pl-1">
              <CalendarIcon className="h-4 w-4 text-accent" strokeWidth={1.5} />
              <h2 className="text-sm font-semibold tracking-[-0.015em] text-fg-primary sm:text-base">
                {range.title}
              </h2>
            </div>
          </div>

          <AnimatedTabs
            layoutGroupId="master-calendar-view-tabs"
            value={view}
            onChange={(val) => setView(val as CalendarViewMode)}
            items={[
              { value: "day", label: "Day" },
              { value: "week", label: "Week" },
              { value: "month", label: "Month" },
            ]}
          />
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2 border-t border-border-subtle pt-3">
          <div className="flex items-center gap-1.5 pr-1 text-xs font-medium text-fg-tertiary">
            <Filter className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>Filters</span>
          </div>

          <select
            aria-label="Filter by client"
            value={clientId}
            onChange={(e) => {
              setClientId(e.target.value);
              setCampaignId("ALL");
            }}
            className="surface-neu-inset h-8 rounded-control border border-border-subtle px-2.5 text-xs text-fg-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
          >
            <option value="ALL">All clients ({data.filters.clients.length})</option>
            {data.filters.clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} · {c.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by campaign"
            value={campaignId}
            onChange={(e) => setCampaignId(e.target.value)}
            className="surface-neu-inset h-8 rounded-control border border-border-subtle px-2.5 text-xs text-fg-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
          >
            <option value="ALL">
              All campaigns ({filteredCampaignOptions.length})
            </option>
            {filteredCampaignOptions.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} · {c.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by rep"
            value={repId}
            onChange={(e) => setRepId(e.target.value)}
            className="surface-neu-inset h-8 rounded-control border border-border-subtle px-2.5 text-xs text-fg-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
          >
            <option value="ALL">All reps ({data.filters.reps.length})</option>
            {data.filters.reps.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="surface-neu-inset h-8 rounded-control border border-border-subtle px-2.5 text-xs text-fg-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
          >
            <option value="ALL">All statuses</option>
            <option value="CONFIRMED">Confirmed</option>
            <option value="COMPLETED">Completed</option>
            <option value="NO_SHOW">No-show</option>
            <option value="CANCELLED">Cancelled</option>
          </select>

          {hasActiveFilters && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 gap-1 text-xs"
              onClick={resetFilters}
            >
              <RotateCcw className="h-3 w-3" strokeWidth={1.5} />
              Reset
            </Button>
          )}
        </div>
      </div>

      {/* Calendar Surface */}
      <Card>
        <CardContent className="overflow-x-auto p-0">
          {/* DAY VIEW */}
          {view === "day" && (() => {
            const dayIso = format(anchorDate, "yyyy-MM-dd");
            const dayBookings = bookingsByDay.get(dayIso) ?? [];
            const offHours = dayBookings.filter((b) => {
              const h = Number(formatInTimeZone(new Date(b.startAt), tz, "H"));
              return h < 8 || h > 22;
            });

            return (
              <div className="min-w-[540px]">
                {offHours.length > 0 && (
                  <div className="border-b border-border-subtle bg-subtle/30 px-4 py-2">
                    <div className="mb-1 text-[10px] font-semibold tracking-wider text-fg-tertiary uppercase">
                      Early / Late Hours
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {offHours.map((b) => (
                        <div key={b.id} className="w-60">
                          {renderBookingPill(b)}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="relative divide-y divide-border-subtle">
                  {dayIso === todayIso && nowLineOffsetPx !== null && (
                    <div
                      aria-hidden="true"
                      style={{ top: `${nowLineOffsetPx}px` }}
                      className="pointer-events-none absolute right-0 left-16 z-10 flex items-center"
                    >
                      <span className="h-2 w-2 rounded-full bg-live shadow-[0_0_8px_var(--live)]" />
                      <span className="h-[1.5px] flex-1 bg-live/70" />
                    </div>
                  )}

                  {HOURS.map((hour) => {
                    const slotBookings = dayBookings.filter(
                      (b) => Number(formatInTimeZone(new Date(b.startAt), tz, "H")) === hour,
                    );
                    return (
                      <div key={hour} className="grid min-h-[60px] grid-cols-[64px_1fr]">
                        <div className="border-r border-border-subtle px-2.5 py-2 text-right font-mono text-[11px] text-fg-tertiary tabular-nums">
                          {String(hour).padStart(2, "0")}:00
                        </div>
                        <div className="grid gap-1.5 p-1.5 sm:grid-cols-2 lg:grid-cols-3">
                          {slotBookings.map((b) => renderBookingPill(b))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {/* WEEK VIEW */}
          {view === "week" && (
            <div className="min-w-[820px]">
              {/* Day headers */}
              <div className="grid grid-cols-[64px_repeat(7,minmax(0,1fr))] border-b border-border-subtle bg-subtle/30">
                <div className="border-r border-border-subtle px-2 py-2.5 text-right font-mono text-[10px] text-fg-tertiary">
                  TIME
                </div>
                {weekDays.map((d) => {
                  const iso = format(d, "yyyy-MM-dd");
                  const isToday = iso === todayIso;
                  const count = (bookingsByDay.get(iso) ?? []).length;
                  return (
                    <button
                      key={iso}
                      type="button"
                      onClick={() => {
                        setAnchorDate(d);
                        setView("day");
                      }}
                      className={cn(
                        "flex items-center justify-between border-r border-border-subtle px-2.5 py-2 text-left transition-colors last:border-r-0 hover:bg-subtle/60 cursor-pointer",
                        isToday && "bg-accent-soft/40",
                      )}
                    >
                      <div>
                        <div className="text-[10px] font-semibold text-fg-tertiary uppercase">
                          {format(d, "EEE")}
                        </div>
                        <div
                          className={cn(
                            "text-sm font-semibold tabular-nums",
                            isToday ? "text-accent" : "text-fg-primary",
                          )}
                        >
                          {format(d, "d MMM")}
                        </div>
                      </div>
                      {count > 0 && (
                        <span className="rounded-pill bg-surface px-1.5 py-0.5 font-mono text-[10px] text-fg-secondary tabular-nums">
                          {count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Hourly grid */}
              <div className="relative divide-y divide-border-subtle">
                {weekDays.some((d) => format(d, "yyyy-MM-dd") === todayIso) &&
                  nowLineOffsetPx !== null && (
                    <div
                      aria-hidden="true"
                      style={{ top: `${nowLineOffsetPx}px` }}
                      className="pointer-events-none absolute right-0 left-16 z-10 flex items-center"
                    >
                      <span className="h-2 w-2 rounded-full bg-live shadow-[0_0_8px_var(--live)]" />
                      <span className="h-[1.5px] flex-1 bg-live/70" />
                    </div>
                  )}

                {HOURS.map((hour) => (
                  <div
                    key={hour}
                    className="grid min-h-[60px] grid-cols-[64px_repeat(7,minmax(0,1fr))]"
                  >
                    <div className="border-r border-border-subtle px-2 py-2 text-right font-mono text-[11px] text-fg-tertiary tabular-nums">
                      {String(hour).padStart(2, "0")}:00
                    </div>
                    {weekDays.map((d) => {
                      const iso = formatInTimeZone(d, tz, "yyyy-MM-dd");
                      const cellBookings = (bookingsByDay.get(iso) ?? []).filter(
                        (b) => Number(formatInTimeZone(new Date(b.startAt), tz, "H")) === hour,
                      );
                      return (
                        <div
                          key={iso}
                          className={cn(
                            "space-y-1 border-r border-border-subtle p-1 last:border-r-0",
                            iso === todayIso && "bg-accent-soft/10",
                          )}
                        >
                          {cellBookings.map((b) => renderBookingPill(b, true))}
                        </div>
                      );
                    })}
                  </div>
                ))}
                {/* Early / Late Off-Hours Row in Week View so bookings outside 08:00–22:00 are never hidden */}
                {weekDays.some((d) =>
                  (bookingsByDay.get(formatInTimeZone(d, tz, "yyyy-MM-dd")) ?? []).some((b) => {
                    const h = Number(formatInTimeZone(new Date(b.startAt), tz, "H"));
                    return h < 8 || h > 22;
                  }),
                ) && (
                  <div className="grid min-h-[52px] grid-cols-[64px_repeat(7,minmax(0,1fr))] bg-subtle/25">
                    <div className="border-r border-border-subtle px-2 py-2 text-right font-mono text-[10px] text-fg-tertiary">
                      Off-hrs
                    </div>
                    {weekDays.map((d) => {
                      const iso = formatInTimeZone(d, tz, "yyyy-MM-dd");
                      const offHours = (bookingsByDay.get(iso) ?? []).filter((b) => {
                        const h = Number(formatInTimeZone(new Date(b.startAt), tz, "H"));
                        return h < 8 || h > 22;
                      });
                      return (
                        <div
                          key={`off-${iso}`}
                          className="space-y-1 border-r border-border-subtle p-1 last:border-r-0"
                        >
                          {offHours.map((b) => renderBookingPill(b, true))}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* MONTH VIEW */}
          {view === "month" && (
            <div className="min-w-[740px]">
              <div className="grid grid-cols-7 border-b border-border-subtle bg-subtle/30 text-[11px] font-semibold text-fg-tertiary uppercase">
                {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((wd) => (
                  <div
                    key={wd}
                    className="border-r border-border-subtle px-3 py-2 last:border-r-0"
                  >
                    {wd}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 divide-x divide-y divide-border-subtle">
                {monthDays.map((d) => {
                  const iso = formatInTimeZone(d, tz, "yyyy-MM-dd");
                  const isToday = iso === todayIso;
                  const inMonth = isSameMonth(d, anchorDate);
                  const dayEvents = bookingsByDay.get(iso) ?? [];
                  const visible = dayEvents.slice(0, 3);
                  const overflow = dayEvents.length - visible.length;

                  return (
                    <div
                      key={iso}
                      className={cn(
                        "min-h-[116px] p-2 transition-colors",
                        !inMonth && "bg-subtle/20 opacity-55",
                        isToday && "bg-accent-soft/20",
                      )}
                    >
                      <div className="mb-1.5 flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() => {
                            setAnchorDate(d);
                            setView("day");
                          }}
                          className={cn(
                            "flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold tabular-nums transition-colors hover:bg-subtle cursor-pointer",
                            isToday
                              ? "bg-accent text-accent-foreground"
                              : "text-fg-primary",
                          )}
                        >
                          {format(d, "d")}
                        </button>
                        {dayEvents.length > 0 && (
                          <span className="font-mono text-[10px] text-fg-tertiary tabular-nums">
                            {dayEvents.length}
                          </span>
                        )}
                      </div>

                      <div className="space-y-1">
                        {visible.map((b) => renderBookingPill(b, true))}
                        {overflow > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setAnchorDate(d);
                              setView("day");
                            }}
                            className="w-full rounded-[4px] px-1.5 py-0.5 text-left text-[10px] font-medium text-accent hover:bg-accent-soft/40 cursor-pointer"
                          >
                            +{overflow} more
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Campaign Palette Legend */}
      {data.filters.campaigns.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-xs text-fg-tertiary">
          <span className="font-medium text-fg-secondary">Campaigns:</span>
          {data.filters.campaigns.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() =>
                setCampaignId((prev) => (prev === c.id ? "ALL" : c.id))
              }
              data-campaign={c.colorId}
              className={cn(
                "camp-pill rounded-pill px-2.5 py-0.5 font-mono text-[11px] font-medium transition-opacity cursor-pointer",
                campaignId !== "ALL" && campaignId !== c.id && "opacity-40",
              )}
            >
              {c.code} · {c.name}
            </button>
          ))}
        </div>
      )}

      {/* Booking Detail Side Sheet */}
      <BookingDetailSheet
        bookingId={selectedBookingId}
        viewerTimezone={tz}
        onClose={() => setSelectedBookingId(null)}
        onMutated={fetchBookings}
      />
    </PageTransition>
  );
}
