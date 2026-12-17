"use client";

import * as React from "react";
import * as Popover from "@radix-ui/react-popover";
import { Command } from "cmdk";
import { Check, ChevronsUpDown, Search } from "lucide-react";
import { cn } from "@/lib/utils";

export interface ComboboxOption {
  value: string;
  label: string;
  hint?: string;
}

export interface ComboboxProps {
  options: ComboboxOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyLabel?: string;
  leadingIcon?: React.ReactNode;
  ariaLabel?: string;
  className?: string;
}

export function Combobox({
  options,
  value,
  onChange,
  placeholder = "Select option…",
  searchPlaceholder = "Search…",
  emptyLabel = "No matching results.",
  leadingIcon,
  ariaLabel,
  className,
}: ComboboxProps) {
  const [open, setOpen] = React.useState(false);
  const listId = React.useId();
  const selected = options.find((opt) => opt.value === value);

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button
          type="button"
          role="combobox"
          aria-label={ariaLabel ?? (selected ? selected.label : placeholder)}
          aria-expanded={open}
          aria-controls={listId}
          className={cn(
            "surface-neu-inset flex h-[38px] w-full items-center justify-between gap-2 rounded-control border border-border-subtle px-3 text-left text-sm text-fg-primary transition-[border-color,box-shadow] duration-150 cursor-pointer",
            "hover:border-border-default focus-visible:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30",
            className,
          )}
        >
          <span className="flex min-w-0 items-center gap-2 truncate">
            {leadingIcon && <span className="shrink-0 text-fg-tertiary">{leadingIcon}</span>}
            <span className={cn("truncate", !selected && "text-fg-tertiary")}>
              {selected ? selected.label : placeholder}
            </span>
          </span>
          <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-fg-tertiary" strokeWidth={1.5} />
        </button>
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={6}
          className="surface-glass z-50 w-[var(--radix-popover-trigger-width)] min-w-[240px] overflow-hidden rounded-card border border-border-default p-1.5"
        >
          <Command className="flex flex-col">
            <div className="flex items-center gap-2 border-b border-border-subtle px-2 pb-1.5">
              <Search className="h-3.5 w-3.5 shrink-0 text-fg-tertiary" strokeWidth={1.5} />
              <Command.Input
                placeholder={searchPlaceholder}
                className="h-7 w-full bg-transparent text-xs text-fg-primary placeholder:text-fg-tertiary focus:outline-none"
              />
            </div>
            <Command.List id={listId} className="mt-1 max-h-56 overflow-y-auto">
              <Command.Empty className="py-5 text-center text-xs text-fg-tertiary">
                {emptyLabel}
              </Command.Empty>
              {options.map((opt) => {
                const active = opt.value === value;
                return (
                  <Command.Item
                    key={opt.value}
                    value={`${opt.label} ${opt.hint ?? ""}`}
                    onSelect={() => {
                      onChange(opt.value);
                      setOpen(false);
                    }}
                    className={cn(
                      "flex cursor-pointer items-center justify-between gap-2 rounded-sm px-2.5 py-2 text-xs text-fg-secondary transition-colors select-none",
                      "data-[selected=true]:bg-subtle data-[selected=true]:text-fg-primary",
                      active && "text-fg-primary font-medium",
                    )}
                  >
                    <span className="truncate">{opt.label}</span>
                    <span className="flex shrink-0 items-center gap-2">
                      {opt.hint && (
                        <span className="font-mono text-[11px] text-fg-tertiary">{opt.hint}</span>
                      )}
                      {active && <Check className="h-3.5 w-3.5 text-accent" strokeWidth={2} />}
                    </span>
                  </Command.Item>
                );
              })}
            </Command.List>
          </Command>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
