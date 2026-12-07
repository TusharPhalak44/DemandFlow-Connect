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
        "relative inline-flex shrink-0 items-center justify-center rounded-[8px] bg-accent text-accent-foreground shadow-[0_0_20px_-4px_var(--accent-glow)]",
        className,
      )}
    >
      <svg
        width={Math.round(size * 0.6)}
        height={Math.round(size * 0.6)}
        viewBox="0 0 20 20"
        fill="none"
        aria-hidden="true"
      >
        <rect x="2.5" y="3.5" width="7" height="13" rx="2" fill="currentColor" fillOpacity="0.95" />
        <path
          d="M12.5 5.5L17.5 10L12.5 14.5"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="13" cy="10" r="1.5" className="fill-live" />
      </svg>
    </span>
  );
}
