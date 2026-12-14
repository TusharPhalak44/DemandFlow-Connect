import * as React from "react";
import { AlertCircle, Calendar, Inbox } from "lucide-react";
import { cn } from "@/lib/utils";

export interface EmptyStateProps {
  title: string;
  description: string;
  action?: React.ReactNode;
  secondaryAction?: React.ReactNode;
  variant?: "calendar" | "inbox" | "error";
  className?: string;
}

export function EmptyState({
  title,
  description,
  action,
  secondaryAction,
  variant = "calendar",
  className,
}: EmptyStateProps) {
  const Icon =
    variant === "error"
      ? AlertCircle
      : variant === "inbox"
        ? Inbox
        : Calendar;

  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-card border border-border-subtle bg-surface px-6 py-10 text-center",
        className,
      )}
    >
      <div
        aria-hidden="true"
        className={cn(
          "mb-4 flex h-11 w-11 items-center justify-center rounded-full",
          variant === "error"
            ? "bg-danger-soft text-danger"
            : "bg-accent-soft text-accent",
        )}
      >
        <Icon className="h-5 w-5" strokeWidth={1.6} />
      </div>
      <h3 className="text-[15px] font-semibold tracking-[-0.01em] text-fg-primary">
        {title}
      </h3>
      <p className="mt-1 max-w-md text-[13px] leading-[1.5] text-fg-secondary">
        {description}
      </p>
      {(action || secondaryAction) && (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          {action}
          {secondaryAction}
        </div>
      )}
    </div>
  );
}
