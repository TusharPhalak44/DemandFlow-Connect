import * as React from "react";
import { cn } from "@/lib/utils";

export interface EmptyStateProps {
  title: string;
  description: string;
  action?: React.ReactNode;
  secondaryAction?: React.ReactNode;
  variant?: "calendar" | "inbox" | "error";
  className?: string;
}

function EmptyIllustration({ variant }: { variant: NonNullable<EmptyStateProps["variant"]> }) {
  return (
    <svg
      width="88"
      height="68"
      viewBox="0 0 88 68"
      fill="none"
      aria-hidden="true"
      className="mx-auto mb-4"
    >
      <rect
        x="10"
        y="10"
        width="68"
        height="48"
        rx="10"
        className="fill-muted stroke-border-default"
        strokeWidth="1.2"
      />
      <line
        x1="10"
        y1="23"
        x2="78"
        y2="23"
        className="stroke-border-subtle"
        strokeWidth="1.2"
      />
      <circle cx="18" cy="16.5" r="2" className="fill-fg-tertiary/60" />
      <circle cx="25" cy="16.5" r="2" className="fill-fg-tertiary/40" />
      <circle cx="32" cy="16.5" r="2" className="fill-fg-tertiary/25" />

      {variant === "error" ? (
        <>
          <circle cx="44" cy="40" r="10" className="fill-danger-soft stroke-danger" strokeWidth="1.5" />
          <path d="M44 35.5V41" className="stroke-danger" strokeWidth="1.75" strokeLinecap="round" />
          <circle cx="44" cy="44.5" r="1" className="fill-danger" />
        </>
      ) : variant === "inbox" ? (
        <>
          <rect x="20" y="31" width="32" height="5" rx="2.5" className="fill-subtle" />
          <rect x="20" y="40" width="46" height="5" rx="2.5" className="fill-subtle" />
          <circle cx="66" cy="33.5" r="4" className="fill-accent-soft stroke-accent" strokeWidth="1.4" />
        </>
      ) : (
        <>
          <rect x="19" y="30" width="14" height="9" rx="3" className="fill-accent-soft stroke-accent" strokeWidth="1.2" />
          <rect x="37" y="30" width="14" height="9" rx="3" className="fill-subtle" />
          <rect x="55" y="30" width="14" height="9" rx="3" className="fill-subtle" />
          <rect x="19" y="43" width="14" height="9" rx="3" className="fill-subtle" />
          <rect x="37" y="43" width="14" height="9" rx="3" className="fill-live-soft stroke-live" strokeWidth="1.2" />
          <rect x="55" y="43" width="14" height="9" rx="3" className="fill-subtle" />
        </>
      )}
    </svg>
  );
}

export function EmptyState({
  title,
  description,
  action,
  secondaryAction,
  variant = "calendar",
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-card border border-dashed border-border-default bg-surface/60 px-6 py-10 text-center",
        className,
      )}
    >
      <EmptyIllustration variant={variant} />
      <h3 className="text-sm font-semibold tracking-[-0.01em] text-fg-primary">
        {title}
      </h3>
      <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-fg-secondary">
        {description}
      </p>
      {(action || secondaryAction) && (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          {action}
          {secondaryAction}
        </div>
      )}
    </div>
  );
}
