"use client";

import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  [
    "inline-flex items-center justify-center gap-2 whitespace-nowrap font-medium",
    "rounded-control text-sm transition-[background-color,box-shadow,border-color,color] duration-150 ease-out select-none cursor-pointer",
    "disabled:pointer-events-none disabled:opacity-45",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas",
    "[&_svg]:pointer-events-none [&_svg]:shrink-0",
  ].join(" "),
  {
    variants: {
      variant: {
        primary: [
          "surface-neu-cta bg-accent text-accent-foreground border border-transparent",
          "hover:bg-accent-hover active:bg-accent-active",
        ].join(" "),
        secondary: [
          "surface-neu-button text-fg-primary border border-border-subtle",
          "hover:border-border-default",
        ].join(" "),
        ghost: [
          "bg-transparent text-fg-secondary border border-transparent",
          "hover:bg-accent-soft hover:text-fg-primary",
        ].join(" "),
        destructive: [
          "surface-neu-button bg-danger-soft text-danger border border-danger-border",
          "hover:bg-danger hover:text-danger-foreground hover:border-danger",
        ].join(" "),
        live: [
          "surface-neu-cta bg-accent text-accent-foreground border border-transparent",
          "hover:bg-accent-hover active:bg-accent-active",
        ].join(" "),
      },
      size: {
        sm: "h-9 px-3.5 text-[13px]",
        md: "h-[38px] px-4 text-sm",
        lg: "h-10 px-5 text-sm",
        icon: "h-[38px] w-[38px] p-0",
        "icon-sm": "h-8 w-8 p-0",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  loading?: boolean;
  loadingText?: string;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant,
      size,
      asChild = false,
      loading = false,
      loadingText,
      disabled,
      children,
      ...props
    },
    ref,
  ) => {
    const Comp = asChild ? Slot : "button";
    const isDisabled = disabled || loading;

    if (asChild) {
      return (
        <Comp
          ref={ref}
          className={cn(buttonVariants({ variant, size }), className)}
          {...props}
        >
          {children}
        </Comp>
      );
    }

    return (
      <Comp
        ref={ref}
        disabled={isDisabled}
        aria-busy={loading || undefined}
        className={cn(buttonVariants({ variant, size }), className)}
        {...props}
      >
        {loading && <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} />}
        {loading && loadingText ? loadingText : children}
      </Comp>
    );
  },
);

Button.displayName = "Button";
