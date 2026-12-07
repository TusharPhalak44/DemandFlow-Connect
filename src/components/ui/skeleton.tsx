import * as React from "react";
import { cn } from "@/lib/utils";

export function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden="true"
      className={cn("animate-shimmer rounded-control bg-muted", className)}
      {...props}
    />
  );
}

export function KpiCardSkeleton() {
  return (
    <div className="surface-card rounded-card border border-border-subtle p-5">
      <div className="flex items-center justify-between">
        <Skeleton className="h-3.5 w-24" />
        <Skeleton className="h-7 w-7 rounded-control" />
      </div>
      <div className="mt-4 flex items-end justify-between">
        <div className="space-y-2.5">
          <Skeleton className="h-7 w-20" />
          <Skeleton className="h-4 w-28 rounded-pill" />
        </div>
        <Skeleton className="h-8 w-24" />
      </div>
    </div>
  );
}

export function TimelineSkeleton() {
  return (
    <div className="space-y-3">
      {[0, 1, 2].map((idx) => (
        <div
          key={idx}
          className="flex items-center justify-between gap-4 rounded-control border border-border-subtle bg-muted/40 p-3.5"
        >
          <div className="flex items-center gap-3">
            <Skeleton className="h-9 w-12" />
            <div className="space-y-2">
              <Skeleton className="h-4 w-48" />
              <Skeleton className="h-3 w-36" />
            </div>
          </div>
          <Skeleton className="h-7 w-20 rounded-pill" />
        </div>
      ))}
    </div>
  );
}
