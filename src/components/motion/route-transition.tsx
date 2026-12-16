"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { getDockRouteIndex, isDetailRoute } from "@/components/shell/dock-nav-config";

const TRANSITION_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

interface TransitionVector {
  enterX: number;
  enterY: number;
  exitX: number;
  exitY: number;
}

function computeVector(prevPath: string | null, nextPath: string): TransitionVector {
  if (!prevPath || prevPath === nextPath) {
    return { enterX: 0, enterY: 0, exitX: 0, exitY: 0 };
  }

  const prevDetail = isDetailRoute(prevPath);
  const nextDetail = isDetailRoute(nextPath);

  // Drill into a detail page -> slide up 16px
  if (!prevDetail && nextDetail) {
    return { enterX: 0, enterY: 16, exitX: 0, exitY: -12 };
  }

  // Return from detail page -> reverse vertical slide
  if (prevDetail && !nextDetail) {
    return { enterX: 0, enterY: -16, exitX: 0, exitY: 16 };
  }

  // Shared-axis horizontal slide following dock order
  const prevIdx = getDockRouteIndex(prevPath);
  const nextIdx = getDockRouteIndex(nextPath);
  const direction = nextIdx >= prevIdx ? 1 : -1;

  return {
    enterX: direction * 24,
    enterY: 0,
    exitX: -direction * 24,
    exitY: 0,
  };
}

/**
 * Route-keyed AnimatePresence wrapper.
 * Only triggers when `pathname` changes — never on internal tabs, filters, or data refreshes.
 */
export function RouteTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const prefersReduced = useReducedMotion();
  const prevPathRef = React.useRef<string | null>(null);
  const vectorRef = React.useRef<TransitionVector>({
    enterX: 0,
    enterY: 0,
    exitX: 0,
    exitY: 0,
  });

  if (prevPathRef.current !== pathname) {
    vectorRef.current = computeVector(prevPathRef.current, pathname);
    prevPathRef.current = pathname;
  }

  const vector = vectorRef.current;

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={pathname}
        initial={
          prefersReduced
            ? { opacity: 0 }
            : { opacity: 0, x: vector.enterX, y: vector.enterY }
        }
        animate={{
          opacity: 1,
          x: 0,
          y: 0,
          transition: {
            duration: prefersReduced ? 0.12 : 0.26,
            ease: TRANSITION_EASE,
          },
        }}
        exit={
          prefersReduced
            ? { opacity: 0, transition: { duration: 0.12 } }
            : {
                opacity: 0,
                x: vector.exitX,
                y: vector.exitY,
                transition: { duration: 0.18, ease: TRANSITION_EASE },
              }
        }
        className="w-full"
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}
