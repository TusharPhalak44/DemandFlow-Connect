import * as React from "react";
import { cn } from "@/lib/utils";

export function BrandMark({
  size = 28,
  className,
}: {
  size?: number;
  className?: string;
}) {
  return (
    <span
      style={{ width: size, height: size }}
      className={cn(
        "surface-neu-cta relative inline-flex shrink-0 items-center justify-center rounded-[8px] bg-accent text-accent-foreground",
        className,
      )}
    >
      <svg
        width={Math.round(size * 0.68)}
        height={Math.round(size * 0.68)}
        viewBox="0 0 22 22"
        fill="none"
        aria-hidden="true"
      >
        <rect x="2.5" y="3.5" width="5.5" height="15" rx="2" fill="currentColor" fillOpacity="0.95" />
        <path
          d="M10.5 11H15"
          stroke="currentColor"
          strokeOpacity="0.85"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <circle cx="16.5" cy="6.75" r="2.25" fill="currentColor" fillOpacity="0.95" />
        <circle cx="16.5" cy="15.25" r="2.25" fill="currentColor" fillOpacity="0.95" />
        <path
          d="M16.5 9V13"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeOpacity="0.78"
        />
        <circle cx="10.25" cy="11" r="1.6" fill="currentColor" />
      </svg>
    </span>
  );
}

export function BrandWordmark({
  iconSize = 26,
  className,
}: {
  iconSize?: number;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <BrandMark size={iconSize} />
      <span className="text-sm font-semibold tracking-[-0.02em] text-fg-primary">
        DemandFlow{" "}
        <span className="font-medium text-accent">Connect</span>
      </span>
    </span>
  );
}
