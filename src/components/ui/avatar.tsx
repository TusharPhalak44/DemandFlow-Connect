import * as React from "react";
import { cn, formatInitials } from "@/lib/utils";
import type { CampaignColorId } from "@/lib/tokens";

export interface AvatarProps {
  name: string;
  colorId?: CampaignColorId;
  size?: "xs" | "sm" | "md" | "lg";
  online?: boolean;
  highlighted?: boolean;
  decorative?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<AvatarProps["size"]>, string> = {
  xs: "h-6 w-6 text-[10px]",
  sm: "h-7 w-7 text-[11px]",
  md: "h-9 w-9 text-xs",
  lg: "h-12 w-12 text-sm",
};

export function Avatar({
  name,
  colorId = 1,
  size = "sm",
  online = false,
  highlighted = false,
  decorative = false,
  className,
}: AvatarProps) {
  return (
    <span
      role={decorative ? undefined : "img"}
      aria-hidden={decorative ? true : undefined}
      title={decorative ? undefined : name}
      aria-label={decorative ? undefined : name}
      data-campaign={colorId}
      className={cn(
        "avatar-tonal relative inline-flex shrink-0 items-center justify-center rounded-pill font-semibold tracking-tight select-none transition-transform duration-150",
        SIZE_CLASSES[size],
        highlighted && "ring-2 ring-accent scale-105",
        className,
      )}
    >
      {formatInitials(name)}
      {online && (
        <span
          aria-hidden="true"
          className="absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-pill border-2 border-surface bg-success"
        />
      )}
    </span>
  );
}

export interface AvatarStackItem {
  id: string;
  name: string;
  colorId?: CampaignColorId;
}

export function AvatarStack({
  items,
  max = 3,
  size = "xs",
  highlightedIds,
  className,
}: {
  items: AvatarStackItem[];
  max?: number;
  size?: "xs" | "sm" | "md";
  highlightedIds?: Set<string>;
  className?: string;
}) {
  const visible = items.slice(0, max);
  const overflow = items.length - visible.length;

  return (
    <div className={cn("flex items-center -space-x-1.5", className)}>
      {visible.map((item) => (
        <Avatar
          key={item.id}
          name={item.name}
          colorId={item.colorId}
          size={size}
          highlighted={highlightedIds?.has(item.id)}
          className="ring-2 ring-surface"
        />
      ))}
      {overflow > 0 && (
        <span
          className={cn(
            "inline-flex items-center justify-center rounded-pill bg-subtle font-mono font-medium text-fg-secondary ring-2 ring-surface tabular-nums",
            SIZE_CLASSES[size],
          )}
        >
          +{overflow}
        </span>
      )}
    </div>
  );
}
