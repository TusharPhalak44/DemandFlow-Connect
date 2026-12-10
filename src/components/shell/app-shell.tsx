"use client";

import * as React from "react";
import { Sidebar, type ShellStats, type ShellUser } from "./sidebar";
import { TopBar } from "./topbar";
import { CommandPalette } from "./command-palette";
import { Sheet } from "@/components/ui/sheet";
import { useTheme } from "@/components/providers/theme-provider";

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
  const [collapsed, setCollapsed] = React.useState(false);
  const [mobileNavOpen, setMobileNavOpen] = React.useState(false);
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

      if (e.key === "[") {
        setCollapsed((c) => !c);
      } else if (e.key.toLowerCase() === "t") {
        toggleTheme();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [toggleTheme]);

  return (
    <div className="flex min-h-screen w-full overflow-x-clip bg-canvas text-fg-primary">
      {/* Desktop Collapsible Sidebar */}
      <div className="sticky top-0 hidden h-screen shrink-0 lg:block">
        <Sidebar
          collapsed={collapsed}
          onToggleCollapse={() => setCollapsed((c) => !c)}
          user={user}
          stats={stats}
        />
      </div>

      {/* Mobile Drawer Navigation */}
      <Sheet
        open={mobileNavOpen}
        onOpenChange={setMobileNavOpen}
        side="left"
        className="max-w-[272px] p-0"
      >
        <div className="-m-5 h-[calc(100%+2.5rem)]">
          <Sidebar
            collapsed={false}
            mobile
            onToggleCollapse={() => {}}
            onNavigate={() => setMobileNavOpen(false)}
            user={user}
            stats={stats}
          />
        </div>
      </Sheet>

      {/* Main Content Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          onOpenMobileNav={() => setMobileNavOpen(true)}
          onOpenCommandPalette={() => setCmdOpen(true)}
          liveMeetingsCount={stats?.liveMeetingsCount ?? 0}
        />
        <main className="relative flex-1">{children}</main>
      </div>

      <CommandPalette open={cmdOpen} onOpenChange={setCmdOpen} />
    </div>
  );
}
