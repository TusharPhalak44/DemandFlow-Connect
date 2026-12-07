"use client";

import * as React from "react";
import Link from "next/link";
import * as Popover from "@radix-ui/react-popover";
import {
  Bell,
  Menu,
  Moon,
  Search,
  Sun,
  Video,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { useTheme } from "@/components/providers/theme-provider";
import { useToast } from "@/components/ui/toast";
import { LivePulseDot } from "@/components/motion/primitives";
import { cn } from "@/lib/utils";

export interface TopBarProps {
  onOpenMobileNav: () => void;
  onOpenCommandPalette: () => void;
}

export function TopBar({ onOpenMobileNav, onOpenCommandPalette }: TopBarProps) {
  const { theme, toggleTheme } = useTheme();
  const { toast } = useToast();
  const [unreadCount, setUnreadCount] = React.useState(2);

  const handleStartMeeting = () => {
    toast({
      tone: "live",
      title: "Instant room ready · df-instant-84k",
      description: "Host link copied to clipboard. Waiting room lobby is enabled for external guests.",
      actions: [
        {
          label: "Simulate lobby request",
          variant: "primary",
          onClick: () => {
            toast({
              tone: "live",
              title: "Maya Lin is waiting in the lobby",
              description: "VP Engineering · Kinetix Robotics (1010-02)",
              actions: [
                {
                  label: "Admit",
                  variant: "primary",
                  onClick: () =>
                    toast({
                      tone: "success",
                      title: "Maya Lin admitted to room",
                    }),
                },
                {
                  label: "Deny",
                  variant: "destructive",
                  onClick: () =>
                    toast({
                      tone: "warning",
                      title: "Guest removed from lobby",
                    }),
                },
              ],
            });
          },
        },
      ],
    });
  };

  return (
    <header className="sticky top-0 z-30 flex h-14 w-full shrink-0 items-center justify-between gap-2 border-b border-border-subtle bg-canvas/85 px-3 backdrop-blur-md sm:gap-3 sm:px-4 lg:px-6">
      <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
        <button
          type="button"
          aria-label="Open navigation menu"
          onClick={onOpenMobileNav}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-control border border-border-subtle bg-surface text-fg-secondary hover:bg-subtle hover:text-fg-primary sm:h-9 sm:w-9 lg:hidden cursor-pointer"
        >
          <Menu className="h-4 w-4" strokeWidth={1.5} />
        </button>

        {/* Global Search Trigger */}
        <button
          type="button"
          onClick={onOpenCommandPalette}
          className={cn(
            "group flex h-8 w-0 min-w-0 flex-1 max-w-md items-center justify-between gap-2 overflow-hidden rounded-control border border-border-default bg-surface/90 px-2.5 text-left text-xs text-fg-tertiary transition-colors duration-150 sm:h-9 sm:px-3 cursor-pointer",
            "hover:border-border-strong hover:text-fg-secondary",
          )}
        >
          <span className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden">
            <Search className="h-3.5 w-3.5 shrink-0 text-fg-tertiary group-hover:text-fg-secondary" strokeWidth={1.5} />
            <span className="truncate sm:hidden">Search…</span>
            <span className="hidden truncate sm:inline">
              Jump to client code (1010), campaign, meeting, or action…
            </span>
          </span>
          <kbd className="hidden shrink-0 rounded-sm border border-border-default bg-muted px-1.5 py-0.5 font-mono text-[10px] text-fg-secondary sm:inline-block">
            ⌘K
          </kbd>
        </button>
      </div>

      {/* Right Action Cluster */}
      <div className="flex shrink-0 items-center gap-1 sm:gap-2">
        <Link
          href="/meetings"
          className="hidden items-center gap-2 rounded-pill border border-live-border bg-live-soft px-2.5 py-1 text-xs font-medium text-live transition-opacity hover:opacity-90 md:inline-flex"
        >
          <LivePulseDot tone="live" />
          <span className="tabular-nums">1 live call</span>
        </Link>

        <Tooltip content={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"} shortcut="T">
          <Button
            variant="ghost"
            size="icon"
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            onClick={toggleTheme}
            className="h-8 w-8 sm:h-9 sm:w-9"
          >
            {theme === "dark" ? (
              <Sun className="h-[17px] w-[17px] sm:h-[18px] sm:w-[18px]" strokeWidth={1.5} />
            ) : (
              <Moon className="h-[17px] w-[17px] sm:h-[18px] sm:w-[18px]" strokeWidth={1.5} />
            )}
          </Button>
        </Tooltip>

        {/* Notifications Popover */}
        <Popover.Root>
          <Popover.Trigger asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Notifications"
              className="relative h-8 w-8 sm:h-9 sm:w-9"
            >
              <Bell className="h-[17px] w-[17px] sm:h-[18px] sm:w-[18px]" strokeWidth={1.5} />
              {unreadCount > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-live sm:top-2 sm:right-2"
                />
              )}
            </Button>
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content
              align="end"
              sideOffset={8}
              className="surface-glass z-50 w-80 rounded-card border border-border-default p-3"
            >
              <div className="mb-2 flex items-center justify-between px-1">
                <span className="text-xs font-semibold text-fg-primary">Notifications</span>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setUnreadCount(0)}
                    className="text-[11px] font-medium text-accent hover:underline cursor-pointer"
                  >
                    Mark all read
                  </button>
                )}
              </div>
              <div className="space-y-2">
                <div className="rounded-control border border-live-border bg-live-soft/60 p-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-fg-primary">
                    <LivePulseDot tone="live" />
                    <span>Lobby waiting · df-1010-kinetix</span>
                  </div>
                  <p className="mt-1 text-[11px] text-fg-secondary">
                    Maya Lin (Kinetix Robotics) is ready to join.
                  </p>
                  <div className="mt-2 flex items-center gap-1.5">
                    <Button
                      size="sm"
                      className="h-7 px-2.5 text-[11px]"
                      onClick={() => {
                        setUnreadCount((c) => Math.max(0, c - 1));
                        toast({ tone: "success", title: "Maya Lin admitted to room" });
                      }}
                    >
                      Admit
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 px-2.5 text-[11px]"
                      onClick={() => {
                        setUnreadCount((c) => Math.max(0, c - 1));
                        toast({ tone: "warning", title: "Guest denied entry" });
                      }}
                    >
                      Deny
                    </Button>
                  </div>
                </div>

                <div className="rounded-control border border-border-subtle bg-surface/80 p-2.5">
                  <div className="text-xs font-medium text-fg-primary">
                    AI MoM ready for approval
                  </div>
                  <p className="mt-0.5 text-[11px] text-fg-secondary">
                    Solstice Commerce · 4 action items extracted from transcript.
                  </p>
                </div>
              </div>
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>

        <Button
          size="sm"
          onClick={handleStartMeeting}
          aria-label="Start meeting"
          className="h-8 w-8 gap-1.5 p-0 sm:h-9 sm:w-auto sm:px-3"
        >
          <Video className="h-3.5 w-3.5" strokeWidth={1.75} />
          <span className="hidden sm:inline">Start meeting</span>
        </Button>
      </div>
    </header>
  );
}
