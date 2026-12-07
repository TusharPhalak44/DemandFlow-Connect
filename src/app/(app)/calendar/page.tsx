"use client";

import * as React from "react";
import { PageTransition } from "@/components/motion/primitives";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AnimatedTabs } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { TEAM_MEMBERS } from "@/lib/demo-data";

const HOURS = ["09:00", "10:00", "11:00", "12:00", "13:00", "14:00", "15:00", "16:00"];
const EVENTS = [
  { id: "e1", dayIdx: 0, rowStart: 1, span: 1, title: "1010-02 · Kinetix", colorId: 1 as const, rep: "Arjun" },
  { id: "e2", dayIdx: 1, rowStart: 2, span: 2, title: "1024-01 · NordicPay", colorId: 3 as const, rep: "Priya" },
  { id: "e3", dayIdx: 2, rowStart: 0, span: 1, title: "1042-01 · Aurelia", colorId: 5 as const, rep: "Daniel" },
  { id: "e4", dayIdx: 3, rowStart: 3, span: 1, title: "1055-01 · RheinLogistik", colorId: 7 as const, rep: "Elena" },
  { id: "e5", dayIdx: 4, rowStart: 1, span: 2, title: "1010-02 · Stratos", colorId: 1 as const, rep: "Arjun" },
];

export default function CalendarPage() {
  const [view, setView] = React.useState("week");
  const reps = TEAM_MEMBERS.slice(0, 4);

  return (
    <PageTransition className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.025em] text-fg-primary">
            Master Campaign Calendar
          </h1>
          <p className="mt-1 text-sm text-fg-secondary">
            Campaign-coloured bookings across all reps with live now-line and resource scheduling.
          </p>
        </div>
        <Badge variant="code">Phase 2c FullCalendar Shell</Badge>
      </div>

      <AnimatedTabs
        layoutGroupId="cal-views"
        value={view}
        onChange={setView}
        items={[
          { value: "week", label: "Week view" },
          { value: "resource", label: "By rep (Resource)" },
        ]}
      />

      <Card>
        <CardHeader className="pb-2">
          <CardTitle>
            {view === "week" ? "Dec 7 – Dec 11, 2026" : "Rep Availability Matrix · Tue Dec 8"}
          </CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <div className="min-w-[680px]">
            <div className="grid grid-cols-6 border-b border-border-subtle pb-2 text-xs font-medium text-fg-tertiary">
              <div className="font-mono">IST</div>
              {(view === "week"
                ? ["Mon 7", "Tue 8", "Wed 9", "Thu 10", "Fri 11"]
                : reps.map((r) => r.name)
              ).map((col, idx) => (
                <div key={col} className="flex items-center gap-2 px-2 text-fg-primary">
                  {view === "resource" && reps[idx] && (
                    <Avatar name={reps[idx]!.name} colorId={reps[idx]!.avatarColor} size="xs" />
                  )}
                  <span>{col}</span>
                </div>
              ))}
            </div>

            <div className="relative divide-y divide-border-subtle">
              {/* Now-line indicator */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute right-0 left-12 top-[118px] z-10 flex items-center"
              >
                <span className="h-2 w-2 rounded-full bg-live shadow-[0_0_8px_var(--live)]" />
                <span className="h-[1.5px] flex-1 bg-live/70" />
              </div>

              {HOURS.map((hour, hIdx) => (
                <div key={hour} className="grid h-14 grid-cols-6 items-start">
                  <div className="pt-1.5 font-mono text-[11px] text-fg-tertiary tabular-nums">
                    {hour}
                  </div>
                  {[0, 1, 2, 3, 4].map((colIdx) => {
                    const ev = EVENTS.find((e) => e.dayIdx === colIdx && e.rowStart === hIdx);
                    return (
                      <div key={colIdx} className="h-full border-l border-border-subtle p-1">
                        {ev && (
                          <div
                            data-campaign={ev.colorId}
                            className="camp-border-l camp-pill rounded-[6px] px-2 py-1 text-[11px] font-medium"
                          >
                            <div className="truncate font-mono">{ev.title}</div>
                            <div className="text-[10px] opacity-80">{ev.rep}</div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    </PageTransition>
  );
}
