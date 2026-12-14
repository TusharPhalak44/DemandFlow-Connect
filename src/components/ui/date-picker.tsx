"use client";

import * as React from "react";
import * as Popover from "@radix-ui/react-popover";
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subMonths,
} from "date-fns";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export interface DatePickerProps {
  value: Date;
  onChange: (date: Date) => void;
  className?: string;
}

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

export function DatePicker({ value, onChange, className }: DatePickerProps) {
  const [open, setOpen] = React.useState(false);
  const [viewMonth, setViewMonth] = React.useState(() => startOfMonth(value));

  const days = React.useMemo(() => {
    const start = startOfWeek(startOfMonth(viewMonth));
    const end = endOfWeek(endOfMonth(viewMonth));
    return eachDayOfInterval({ start, end });
  }, [viewMonth]);

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button
          type="button"
          className={cn(
            "surface-neu-inset flex h-[38px] w-full items-center justify-between gap-2 rounded-control border border-border-subtle px-3 text-sm text-fg-primary transition-[border-color,box-shadow] duration-150 cursor-pointer",
            "hover:border-border-default focus-visible:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30",
            className,
          )}
        >
          <span className="flex items-center gap-2 truncate tabular-nums">
            <CalendarIcon className="h-4 w-4 text-fg-tertiary" strokeWidth={1.5} />
            <span>{format(value, "EEE, MMM d, yyyy")}</span>
          </span>
        </button>
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={6}
          className="surface-glass z-50 w-72 rounded-card border border-border-default p-3.5"
        >
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-semibold tracking-tight text-fg-primary">
              {format(viewMonth, "MMMM yyyy")}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() => setViewMonth((m) => subMonths(m, 1))}
                className="flex h-7 w-7 items-center justify-center rounded-sm text-fg-secondary hover:bg-subtle hover:text-fg-primary cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
              </button>
              <button
                type="button"
                aria-label="Next month"
                onClick={() => setViewMonth((m) => addMonths(m, 1))}
                className="flex h-7 w-7 items-center justify-center rounded-sm text-fg-secondary hover:bg-subtle hover:text-fg-primary cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center">
            {WEEKDAYS.map((wd) => (
              <span key={wd} className="pb-1 text-[11px] font-medium text-fg-tertiary">
                {wd}
              </span>
            ))}
            {days.map((day) => {
              const selected = isSameDay(day, value);
              const inMonth = isSameMonth(day, viewMonth);
              return (
                <button
                  key={day.toISOString()}
                  type="button"
                  onClick={() => {
                    onChange(day);
                    setOpen(false);
                  }}
                  className={cn(
                    "flex h-8 w-8 items-center justify-center rounded-control text-xs tabular-nums transition-colors cursor-pointer",
                    selected
                      ? "bg-accent font-semibold text-accent-foreground"
                      : inMonth
                        ? "text-fg-primary hover:bg-subtle"
                        : "text-fg-disabled hover:bg-subtle/60",
                  )}
                >
                  {format(day, "d")}
                </button>
              );
            })}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
