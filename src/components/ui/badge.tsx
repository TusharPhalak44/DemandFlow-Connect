import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import type { CampaignColorId } from "@/lib/tokens";
import { LivePulseDot } from "@/components/motion/primitives";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-pill border px-2.5 py-0.5 text-xs font-medium transition-colors duration-150 whitespace-nowrap",
  {
    variants: {
      variant: {
        neutral: "bg-subtle text-fg-secondary border-border-subtle",
        accent: "bg-accent-soft text-accent-text border-accent-border",
        live: "bg-accent-soft text-accent-text border-accent-border",
        success: "bg-success-soft text-success border-success-border",
        warning: "bg-warning-soft text-warning border-warning-border",
        danger: "bg-danger-soft text-danger border-danger-border",
        code: "surface-neu-inset text-fg-primary border-border-subtle font-mono tracking-tight rounded-pill px-2.5 py-0.5 tabular-nums",
      },
    },
    defaultVariants: {
      variant: "neutral",
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export interface StatusPillProps extends React.HTMLAttributes<HTMLSpanElement> {
  status: "live" | "recording" | "confirmed" | "pending" | "overdue" | "paused" | "draft";
  label?: string;
}

const STATUS_MAP: Record<
  StatusPillProps["status"],
  { variant: NonNullable<BadgeProps["variant"]>; defaultLabel: string; pulse?: "live" | "danger" }
> = {
  live: { variant: "live", defaultLabel: "Live", pulse: "live" },
  recording: { variant: "danger", defaultLabel: "Recording", pulse: "danger" },
  confirmed: { variant: "success", defaultLabel: "Confirmed" },
  pending: { variant: "warning", defaultLabel: "Awaiting approval" },
  overdue: { variant: "danger", defaultLabel: "Overdue" },
  paused: { variant: "neutral", defaultLabel: "Paused" },
  draft: { variant: "neutral", defaultLabel: "Draft" },
};

export function StatusPill({ status, label, className, ...props }: StatusPillProps) {
  const cfg = STATUS_MAP[status];
  return (
    <Badge variant={cfg.variant} className={className} {...props}>
      {cfg.pulse ? (
        <LivePulseDot tone={cfg.pulse} />
      ) : (
        <span
          aria-hidden="true"
          className={cn(
            "h-1.5 w-1.5 rounded-full",
            cfg.variant === "success" && "bg-success-dot",
            cfg.variant === "warning" && "bg-warning-dot",
            cfg.variant === "danger" && "bg-danger-dot",
            cfg.variant === "neutral" && "bg-fg-muted",
          )}
        />
      )}
      <span>{label ?? cfg.defaultLabel}</span>
    </Badge>
  );
}

export function CampaignBadge({
  code,
  name,
  colorId,
  className,
}: {
  code: string;
  name?: string;
  colorId: CampaignColorId;
  className?: string;
}) {
  return (
    <span
      data-campaign={colorId}
      className={cn(
        "camp-pill inline-flex items-center gap-1.5 rounded-pill px-2.5 py-0.5 text-xs font-medium",
        className,
      )}
    >
      <span aria-hidden="true" className="camp-dot h-1.5 w-1.5 shrink-0 rounded-full" />
      <span className="font-mono tabular-nums tracking-tight">{code}</span>
      {name && <span className="truncate font-sans opacity-90">· {name}</span>}
    </span>
  );
}
