"use client";

import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, CheckCircle2, Info, Radio, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { SPRING_OVERLAY } from "@/components/motion/primitives";

export interface ToastAction {
  label: string;
  variant?: "primary" | "ghost" | "destructive";
  onClick: () => void;
}

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  tone?: "default" | "success" | "warning" | "danger" | "live";
  actions?: ToastAction[];
  durationMs?: number;
}

interface ToastContextValue {
  toast: (item: Omit<ToastItem, "id">) => string;
  dismiss: (id: string) => void;
}

const ToastContext = React.createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = React.useState<ToastItem[]>([]);

  const dismiss = React.useCallback((id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const toast = React.useCallback(
    (input: Omit<ToastItem, "id">) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setItems((prev) => [...prev.slice(-3), { ...input, id }]);
      const duration = input.durationMs ?? (input.actions?.length ? 9000 : 4200);
      if (duration > 0) {
        window.setTimeout(() => dismiss(id), duration);
      }
      return id;
    },
    [dismiss],
  );

  return (
    <ToastContext.Provider value={{ toast, dismiss }}>
      {children}
      <div
        role="region"
        aria-live="polite"
        aria-label="Notifications"
        className="pointer-events-none fixed right-4 bottom-4 z-[60] flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2.5"
      >
        <AnimatePresence initial={false}>
          {items.map((item) => {
            const Icon =
              item.tone === "success"
                ? CheckCircle2
                : item.tone === "warning" || item.tone === "danger"
                  ? AlertTriangle
                  : item.tone === "live"
                    ? Radio
                    : Info;
            const toneClass =
              item.tone === "success"
                ? "text-success"
                : item.tone === "warning"
                  ? "text-warning"
                  : item.tone === "danger"
                    ? "text-danger"
                    : item.tone === "live"
                      ? "text-live"
                      : "text-accent";

            return (
              <motion.div
                key={item.id}
                layout
                initial={{ opacity: 0, y: 12, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.97 }}
                transition={SPRING_OVERLAY}
                className="surface-glass pointer-events-auto rounded-card border border-border-default p-3.5 text-fg-primary"
              >
                <div className="flex items-start gap-3">
                  <Icon className={cn("mt-0.5 h-4 w-4 shrink-0", toneClass)} strokeWidth={1.75} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-fg-primary">{item.title}</p>
                    {item.description && (
                      <p className="mt-0.5 text-xs leading-relaxed text-fg-secondary">
                        {item.description}
                      </p>
                    )}
                    {item.actions && item.actions.length > 0 && (
                      <div className="mt-2.5 flex items-center gap-2">
                        {item.actions.map((action) => (
                          <button
                            key={action.label}
                            type="button"
                            onClick={() => {
                              action.onClick();
                              dismiss(item.id);
                            }}
                            className={cn(
                              "rounded-control px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer",
                              action.variant === "primary" &&
                                "bg-accent text-accent-foreground hover:bg-accent-hover",
                              action.variant === "destructive" &&
                                "bg-danger-soft text-danger hover:bg-danger hover:text-danger-foreground",
                              (!action.variant || action.variant === "ghost") &&
                                "bg-subtle text-fg-secondary hover:text-fg-primary",
                            )}
                          >
                            {action.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    aria-label="Dismiss notification"
                    onClick={() => dismiss(item.id)}
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-sm text-fg-tertiary hover:bg-subtle hover:text-fg-primary cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" strokeWidth={1.5} />
                  </button>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = React.useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside ToastProvider");
  return ctx;
}
