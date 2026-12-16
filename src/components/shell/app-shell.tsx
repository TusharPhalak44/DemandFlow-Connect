"use client";

import * as React from "react";
import { TopBar } from "./topbar";
import { FloatingDock } from "./floating-dock";
import { CommandPalette } from "./command-palette";
import { RouteTransition } from "@/components/motion/route-transition";
import { useTheme } from "@/components/providers/theme-provider";
import type { ShellStats, ShellUser } from "./dock-nav-config";

export type { ShellUser, ShellStats };

export function AppShell({
  children,
  user,
  stats,
}: {
  children: React.ReactNode;
  user?: ShellUser | null;
  stats?: ShellStats;
}) {
  const [cmdOpen, setCmdOpen] = React.useState(false);
  const { toggleTheme } = useTheme();

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT" ||
        target?.isContentEditable;
      if (isInput || e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key.toLowerCase() === "t") {
        toggleTheme();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [toggleTheme]);

  return (
    <div className="flex min-h-screen w-full flex-col overflow-x-clip bg-canvas text-fg-primary">
      {/* Slim 56px Floating Glass TopBar */}
      <TopBar
        onOpenCommandPalette={() => setCmdOpen(true)}
        user={user}
        stats={stats}
      />

      {/* Main Content Area with Dock Bottom Clearance (64px dock + 16px gap + 24px buffer) */}
      <main className="relative flex-1 pb-[104px]">
        <RouteTransition>{children}</RouteTransition>
      </main>

      {/* macOS-style Floating Glass Dock (Desktop) & Bottom Bar + More Sheet (Mobile) */}
      <FloatingDock user={user} stats={stats} />

      {/* Global Command Palette (Cmd/Ctrl+K) */}
      <CommandPalette
        open={cmdOpen}
        onOpenChange={setCmdOpen}
        publicBookingHref={stats?.publicBookingHref}
        agentBookingHref={stats?.agentBookingHref}
      />
    </div>
  );
}
