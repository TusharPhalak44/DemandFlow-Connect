"use client";

import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EASE_OUT } from "@/components/motion/primitives";
import { WEEKLY_BOOKINGS_BY_CAMPAIGN, type WeeklyCampaignDay } from "@/lib/demo-data";
import { cn } from "@/lib/utils";

const LEGEND_ITEMS = [
  { code: "1010-02", label: "VantaScale Demo", colorId: 1 as const },
  { code: "1024-01", label: "Northstar CFO", colorId: 3 as const },
  { code: "1042-01", label: "Helios Clinical", colorId: 5 as const },
  { code: "1055-01", label: "Meridian EMEA", colorId: 7 as const },
];

const Y_AXIS_TICKS = [15, 10, 5, 0] as const;

export function CampaignStackedBar({
  days = WEEKLY_BOOKINGS_BY_CAMPAIGN,
}: {
  days?: WeeklyCampaignDay[];
}) {
  const [hoveredIdx, setHoveredIdx] = React.useState<number | null>(null);
  const [pinnedIdx, setPinnedIdx] = React.useState<number>(3);

  const activeIdx = hoveredIdx ?? pinnedIdx;
  const maxScale = 15;

  const weeklyTotal = React.useMemo(
    () => days.reduce((acc, d) => acc + d.segments.reduce((s, seg) => s + seg.count, 0), 0),
    [days],
  );

  const activeDay = days[activeIdx] ?? days[days.length - 1];
  const activeDayTotal = activeDay
    ? activeDay.segments.reduce((s, seg) => s + seg.count, 0)
    : 0;

  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="pb-2">
        <div>
          <div className="flex items-center gap-2">
            <CardTitle>Bookings by campaign</CardTitle>
            <Badge variant="code">{weeklyTotal} this wk</Badge>
          </div>
          <CardDescription>Confirmed appointments stacked across active client desks</CardDescription>
        </div>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col justify-between pt-2">
        {/* Chart Plot Area with Y-Axis Ticks & Floating Hover Breakdown Card */}
        <div
          className="relative pt-14"
          onMouseLeave={() => setHoveredIdx(null)}
        >
          {/* Floating Glass Hover Breakdown Card */}
          <AnimatePresence mode="wait">
            {activeDay && (
              <motion.div
                key={activeDay.day}
                initial={{ opacity: 0, y: 3 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -2 }}
                transition={{ duration: 0.15, ease: EASE_OUT }}
                style={{
                  left: `${Math.min(72, Math.max(8, (activeIdx / Math.max(days.length - 1, 1)) * 64 + 8))}%`,
                }}
                className="surface-glass pointer-events-none absolute top-0 z-20 w-52 -translate-x-1/4 rounded-control border border-border-default px-3 py-2"
              >
                <div className="flex items-center justify-between border-b border-border-subtle pb-1 text-[11px]">
                  <span className="font-semibold text-fg-primary">
                    {activeDay.day}, {activeDay.dateLabel}
                  </span>
                  <span className="font-mono font-semibold text-accent tabular-nums">
                    {activeDayTotal} booked
                  </span>
                </div>
                <div className="mt-1.5 grid grid-cols-2 gap-x-2.5 gap-y-1">
                  {activeDay.segments.map((seg) => (
                    <span
                      key={seg.campaignCode}
                      data-campaign={seg.colorId}
                      className="inline-flex items-center justify-between gap-1 font-mono text-[10px] text-fg-secondary tabular-nums"
                    >
                      <span className="inline-flex items-center gap-1">
                        <span className="camp-dot h-1.5 w-1.5 rounded-full" />
                        <span>{seg.campaignCode}</span>
                      </span>
                      <span className="font-semibold text-fg-primary">{seg.count}</span>
                    </span>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="relative flex h-48 items-end gap-2">
            {/* Subtle Y-Axis Ticks + Guide Lines */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-4 bottom-7 flex flex-col justify-between"
            >
              {Y_AXIS_TICKS.map((tick) => (
                <div key={tick} className="flex items-center gap-2.5">
                  <span className="w-5 text-right font-mono text-[10px] text-fg-tertiary tabular-nums">
                    {tick}
                  </span>
                  <div className="flex-1 border-t border-dashed border-border-subtle" />
                </div>
              ))}
            </div>

            {/* Bars Container (offset for Y-axis ticks) */}
            <div className="relative z-10 flex h-full flex-1 items-end justify-between gap-2.5 pl-7">
              {days.map((day, idx) => {
                const total = day.segments.reduce((sum, s) => sum + s.count, 0);
                const isActive = activeIdx === idx;
                const heightPct = Math.min(100, Math.round((total / maxScale) * 100));

                return (
                  <button
                    key={day.day}
                    type="button"
                    onMouseEnter={() => {
                      setHoveredIdx(idx);
                      setPinnedIdx(idx);
                    }}
                    onFocus={() => {
                      setHoveredIdx(idx);
                      setPinnedIdx(idx);
                    }}
                    onClick={() => setPinnedIdx(idx)}
                    className="group relative flex h-full flex-1 flex-col items-center justify-end gap-2 focus:outline-none cursor-pointer"
                  >
                    <span
                      className={cn(
                        "font-mono text-[11px] tabular-nums transition-colors",
                        isActive ? "font-semibold text-fg-primary" : "text-fg-tertiary",
                      )}
                    >
                      {total}
                    </span>

                    <div className="flex h-36 w-full max-w-[44px] items-end">
                      <div
                        style={{ height: `${heightPct}%` }}
                        className={cn(
                          "flex w-full flex-col-reverse overflow-hidden rounded-[7px] border transition-all duration-200",
                          isActive
                            ? "border-border-strong ring-2 ring-accent/35"
                            : "border-transparent opacity-85 group-hover:opacity-100",
                        )}
                      >
                        {day.segments.map((seg) => {
                          const segPct = (seg.count / total) * 100;
                          return (
                            <span
                              key={seg.campaignCode}
                              data-campaign={seg.colorId}
                              style={{ height: `${segPct}%` }}
                              className="camp-dot segment-luminance block w-full border-t border-canvas/35 first:border-t-0"
                            />
                          );
                        })}
                      </div>
                    </div>

                    <span
                      className={cn(
                        "text-xs font-medium transition-colors",
                        isActive ? "text-fg-primary" : "text-fg-tertiary",
                      )}
                    >
                      {day.day}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Campaign Legend */}
        <div className="mt-4 grid grid-cols-2 gap-x-3 gap-y-2 border-t border-border-subtle pt-3.5">
          {LEGEND_ITEMS.map((item) => (
            <div
              key={item.code}
              data-campaign={item.colorId}
              className="flex min-w-0 items-center gap-2 text-xs"
            >
              <span className="camp-dot h-2 w-2 shrink-0 rounded-full" />
              <span className="font-mono text-[11px] text-fg-primary tabular-nums">
                {item.code}
              </span>
              <span className="truncate text-fg-tertiary">{item.label}</span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
