import * as React from "react";
import { cn } from "@/lib/utils";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  leadingIcon?: React.ReactNode;
  trailingSlot?: React.ReactNode;
  error?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type = "text", leadingIcon, trailingSlot, error, ...props }, ref) => {
    return (
      <div className="w-full">
        <div
          className={cn(
            "surface-neu-inset relative flex h-[38px] w-full items-center rounded-control border transition-[border-color,box-shadow] duration-150 ease-out",
            error
              ? "border-danger focus-within:ring-2 focus-within:ring-danger/30"
              : "border-border-subtle hover:border-border-default focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/25",
            props.disabled && "cursor-not-allowed opacity-50",
          )}
        >
          {leadingIcon && (
            <span className="pointer-events-none flex items-center pl-3 text-fg-muted">
              {leadingIcon}
            </span>
          )}
          <input
            type={type}
            ref={ref}
            aria-invalid={Boolean(error) || undefined}
            className={cn(
              "h-full w-full bg-transparent px-3 text-sm text-fg-primary placeholder:text-fg-muted focus:outline-none disabled:cursor-not-allowed",
              leadingIcon && "pl-2",
              trailingSlot && "pr-2",
              className,
            )}
            {...props}
          />
          {trailingSlot && (
            <span className="flex items-center pr-2.5 text-fg-muted">
              {trailingSlot}
            </span>
          )}
        </div>
        {error && (
          <p className="mt-1.5 text-xs text-danger" role="alert">
            {error}
          </p>
        )}
      </div>
    );
  },
);

Input.displayName = "Input";
