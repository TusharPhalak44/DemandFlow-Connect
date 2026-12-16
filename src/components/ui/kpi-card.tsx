import * as React from "react";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { Card } from "./card";
import { cn } from "@/lib/utils";

export interface KpiCardProps {
  label: string;
  value: string;
  delta: string;
  deltaTone?: "positive" | "negative" | "neutral";
  footnote?: string;
  sparkline?: number[];
  accentTone?: "accent" | "success" | "live" | "warning";
  icon?: React.ReactNode;
  className?: string;
}

function buildSparklinePath(values: number[], width: number, height: number) {
  if (values.length < 2) return "";
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const padY = 4;
  const stepX = width / (values.length - 1);

  return values
    .map((v, i) => {
      const x = i * stepX;
      const y = height - padY - ((v - min) / range) * (height - padY * 2);
      return `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");
}

export function KpiCard({
  label,
  value,
  delta,
  deltaTone = "positive",
  footnote,
  sparkline,
  icon,
  className,
}: KpiCardProps) {
  const line = React.useMemo(
    () => buildSparklinePath(sparkline ?? [], 104, 32),
    [sparkline],
  );

  return (
    <Card
      className={cn(
        "group flex flex-col justify-between p-5 sm:p-6 hover:border-border-default",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[13px] font-medium text-fg-secondary">{label}</span>
        {icon && (
          <span className="flex h-8 w-8 items-center justify-center rounded-control bg-accent-soft text-accent">
            {icon}
          </span>
        )}
      </div>

      <div className="mt-3 flex items-end justify-between gap-3">
        <div className="text-[30px] leading-[1.1] font-semibold tracking-[-0.025em] text-fg-primary tabular-nums">
          {value}
        </div>

        {line && (
          <svg
            width="92"
            height="28"
            viewBox="0 0 104 32"
            fill="none"
            aria-hidden="true"
            className="shrink-0 overflow-visible text-accent/60"
          >
            <path
              d={line}
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}
      </div>

      <div className="mt-3 flex items-center gap-2 whitespace-nowrap">
        <span
          className={cn(
            "inline-flex shrink-0 items-center gap-0.5 rounded-pill px-2.5 py-0.5 text-xs font-medium tabular-nums",
            deltaTone === "positive" && "bg-success-soft text-success",
            deltaTone === "negative" && "bg-danger-soft text-danger",
            deltaTone === "neutral" && "bg-subtle text-fg-secondary",
          )}
        >
          {deltaTone === "positive" && <ArrowUpRight className="h-3 w-3" strokeWidth={1.75} />}
          {deltaTone === "negative" && <ArrowDownRight className="h-3 w-3" strokeWidth={1.75} />}
          {delta}
        </span>
        {footnote && <span className="truncate text-xs text-fg-secondary">{footnote}</span>}
      </div>
    </Card>
  );
}
