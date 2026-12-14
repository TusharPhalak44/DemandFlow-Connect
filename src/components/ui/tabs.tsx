"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { EASE_OUT } from "@/components/motion/primitives";

export interface TabItem {
  value: string;
  label: string;
  count?: number;
  icon?: React.ReactNode;
}

export interface AnimatedTabsProps {
  items: TabItem[];
  value: string;
  onChange: (value: string) => void;
  layoutGroupId?: string;
  className?: string;
}

export function AnimatedTabs({
  items,
  value,
  onChange,
  layoutGroupId,
  className,
}: AnimatedTabsProps) {
  const autoId = React.useId();
  const groupId = layoutGroupId ?? `tabs-underline-${autoId}`;

  return (
    <div
      role="tablist"
      className={cn(
        "surface-neu-inset no-scrollbar inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-control border border-border-subtle p-1",
        className,
      )}
    >
      {items.map((item) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(item.value)}
            className={cn(
              "relative flex items-center gap-2 whitespace-nowrap rounded-sm px-3 py-1.5 text-[13px] font-medium transition-colors duration-150 cursor-pointer",
              active
                ? "text-accent"
                : "text-fg-secondary hover:text-fg-primary",
            )}
          >
            {active && (
              <motion.span
                layoutId={groupId}
                transition={{ duration: 0.18, ease: EASE_OUT }}
                className="surface-neu-button absolute inset-0 rounded-sm border border-border-subtle bg-elevated"
              />
            )}
            <span className="relative z-10 flex items-center gap-2">
              {item.icon && <span className="shrink-0">{item.icon}</span>}
              <span>{item.label}</span>
              {typeof item.count === "number" && (
                <span
                  className={cn(
                    "rounded-pill px-1.5 py-0.5 text-[11px] font-medium tabular-nums",
                    active
                      ? "bg-accent-soft text-accent"
                      : "bg-subtle text-fg-secondary",
                  )}
                >
                  {item.count}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}
