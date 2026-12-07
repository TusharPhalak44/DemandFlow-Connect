"use client";

import * as React from "react";
import { motion, useReducedMotion, type HTMLMotionProps } from "framer-motion";
import { cn } from "@/lib/utils";

export const EASE_OUT: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const SPRING_OVERLAY = {
  type: "spring" as const,
  stiffness: 420,
  damping: 34,
  mass: 0.8,
};

export function PageTransition({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const prefersReduced = useReducedMotion();
  return (
    <motion.div
      initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: EASE_OUT }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerList({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const prefersReduced = useReducedMotion();
  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={{
        hidden: {},
        visible: {
          transition: {
            staggerChildren: prefersReduced ? 0 : 0.03,
          },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({
  children,
  className,
  ...props
}: HTMLMotionProps<"div">) {
  const prefersReduced = useReducedMotion();
  return (
    <motion.div
      variants={{
        hidden: prefersReduced ? { opacity: 1 } : { opacity: 0, y: 4 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.2, ease: EASE_OUT },
        },
      }}
      className={className}
      {...props}
    >
      {children}
    </motion.div>
  );
}

export function LivePulseDot({
  tone = "live",
  size = "sm",
  className,
}: {
  tone?: "live" | "danger" | "success";
  size?: "sm" | "md";
  className?: string;
}) {
  const dotColor =
    tone === "danger"
      ? "bg-danger"
      : tone === "success"
        ? "bg-success"
        : "bg-live";
  const dimensions = size === "md" ? "h-2.5 w-2.5" : "h-2 w-2";

  return (
    <span className={cn("relative inline-flex shrink-0 items-center justify-center", dimensions, className)}>
      <span
        aria-hidden="true"
        className={cn("animate-live-ring absolute inset-0 rounded-full opacity-75", dotColor)}
      />
      <span className={cn("relative rounded-full", dimensions, dotColor)} />
    </span>
  );
}

export function CheckmarkDraw({
  size = 44,
  className,
}: {
  size?: number;
  className?: string;
}) {
  const prefersReduced = useReducedMotion();
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      className={cn("text-success", className)}
    >
      <motion.circle
        cx="24"
        cy="24"
        r="21"
        stroke="currentColor"
        strokeWidth="2"
        strokeOpacity="0.3"
        initial={prefersReduced ? { pathLength: 1 } : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.35, ease: EASE_OUT }}
      />
      <motion.path
        d="M15.5 24.5L21.5 30.5L33 18.5"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={prefersReduced ? { pathLength: 1 } : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.32, delay: prefersReduced ? 0 : 0.14, ease: EASE_OUT }}
      />
    </svg>
  );
}

export function StreamingText({
  text,
  speedMs = 45,
  streaming = true,
  className,
}: {
  text: string;
  speedMs?: number;
  streaming?: boolean;
  className?: string;
}) {
  const prefersReduced = useReducedMotion();
  const words = React.useMemo(() => text.split(" "), [text]);
  const [visibleCount, setVisibleCount] = React.useState(
    prefersReduced || !streaming ? words.length : 0,
  );

  React.useEffect(() => {
    if (prefersReduced || !streaming) {
      setVisibleCount(words.length);
      return;
    }
    setVisibleCount(1);
    const interval = window.setInterval(() => {
      setVisibleCount((prev) => {
        if (prev >= words.length) {
          window.clearInterval(interval);
          return prev;
        }
        return prev + 1;
      });
    }, speedMs);
    return () => window.clearInterval(interval);
  }, [words, speedMs, streaming, prefersReduced]);

  const isGenerating = visibleCount < words.length;

  return (
    <p className={cn("text-sm leading-relaxed text-fg-secondary", className)}>
      <span>{words.slice(0, visibleCount).join(" ")}</span>
      {isGenerating && (
        <span className="ai-shimmer-text ml-1.5 inline-flex items-center font-medium">
          synthesizing…
        </span>
      )}
    </p>
  );
}
