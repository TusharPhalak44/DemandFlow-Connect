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
        "no-scrollbar flex items-center gap-1 overflow-x-auto border-b border-border-subtle",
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
              "relative flex items-center gap-2 whitespace-nowrap px-3 py-2.5 text-sm font-medium transition-colors duration-150 cursor-pointer",
              active
                ? "text-fg-primary"
                : "text-fg-secondary hover:text-fg-primary",
            )}
          >
            {item.icon && <span className="shrink-0">{item.icon}</span>}
            <span>{item.label}</span>
            {typeof item.count === "number" && (
              <span
                className={cn(
                  "rounded-pill px-1.5 py-0.5 font-mono text-[11px] tabular-nums",
                  active
                    ? "bg-accent-soft text-accent"
                    : "bg-subtle text-fg-tertiary",
                )}
              >
                {item.count}
              </span>
            )}
            {active && (
              <motion.span
                layoutId={groupId}
                transition={{ duration: 0.2, ease: EASE_OUT }}
                className="absolute right-1 bottom-0 left-1 h-0.5 rounded-pill bg-accent"
              />
            )}
          </button>
        );
      })}
    </div>
  );
}
