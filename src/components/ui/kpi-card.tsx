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

function buildSparklinePaths(values: number[], width: number, height: number) {
  if (values.length < 2) return { line: "", area: "" };
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const padY = 4;
  const stepX = width / (values.length - 1);

  const points = values.map((v, i) => {
    const x = i * stepX;
    const y = height - padY - ((v - min) / range) * (height - padY * 2);
    return { x, y };
  });

  const line = points
    .map((p, idx) => `${idx === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" ");

  const area = `${line} L ${width} ${height} L 0 ${height} Z`;
  return { line, area };
}

export function KpiCard({
  label,
  value,
  delta,
  deltaTone = "positive",
  footnote,
  sparkline,
  accentTone = "accent",
  icon,
  className,
}: KpiCardProps) {
  const gradientId = React.useId();
  const { line, area } = React.useMemo(
    () => buildSparklinePaths(sparkline ?? [], 112, 34),
    [sparkline],
  );

  const strokeClass =
    accentTone === "success"
      ? "text-success"
      : accentTone === "live"
        ? "text-live"
        : accentTone === "warning"
          ? "text-warning"
          : "text-accent";

  return (
    <Card className={cn("group flex flex-col justify-between p-5 hover:border-border-default", className)}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-fg-secondary">{label}</span>
        {icon && (
          <span className="flex h-7 w-7 items-center justify-center rounded-control bg-subtle text-fg-tertiary transition-colors group-hover:text-fg-primary">
            {icon}
          </span>
        )}
      </div>

      <div className="mt-3 flex items-end justify-between gap-3">
        <div className="text-[28px] leading-none font-semibold tracking-[-0.03em] text-fg-primary tabular-nums">
          {value}
        </div>

        {line && (
          <svg
            width="96"
            height="30"
            viewBox="0 0 112 34"
            fill="none"
            aria-hidden="true"
            className={cn("shrink-0 overflow-visible", strokeClass)}
          >
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="currentColor" stopOpacity="0.28" />
                <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
              </linearGradient>
            </defs>
            {area && <path d={area} fill={`url(#${gradientId})`} />}
            <path
              d={line}
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}
      </div>

      <div className="mt-3 flex items-center gap-2 whitespace-nowrap">
        <span
          className={cn(
            "inline-flex shrink-0 items-center gap-0.5 rounded-pill px-2 py-0.5 text-[11px] font-medium tabular-nums",
            deltaTone === "positive" && "bg-success-soft text-success",
            deltaTone === "negative" && "bg-danger-soft text-danger",
            deltaTone === "neutral" && "bg-subtle text-fg-secondary",
          )}
        >
          {deltaTone === "positive" && <ArrowUpRight className="h-3 w-3" strokeWidth={1.75} />}
          {deltaTone === "negative" && <ArrowDownRight className="h-3 w-3" strokeWidth={1.75} />}
          {delta}
        </span>
        {footnote && <span className="truncate text-[11px] text-fg-tertiary">{footnote}</span>}
      </div>
    </Card>
  );
}
