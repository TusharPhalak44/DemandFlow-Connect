"use client";

import * as React from "react";
import Link from "next/link";
import { signOut } from "next-auth/react";
import * as Popover from "@radix-ui/react-popover";
import {
  Bell,
  Check,
  ChevronsUpDown,
  LogOut,
  Moon,
  Palette,
  Search,
  Settings,
  Sun,
  Video,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { Avatar } from "@/components/ui/avatar";
import { BrandMark } from "./brand-mark";
import { useTheme } from "@/components/providers/theme-provider";
import { LivePulseDot } from "@/components/motion/primitives";
import { ROLE_META } from "@/features/auth/lib/roles";
import type { ShellStats, ShellUser } from "./dock-nav-config";
import { cn } from "@/lib/utils";

export interface TopBarProps {
  onOpenCommandPalette: () => void;
  user?: ShellUser | null;
  stats?: ShellStats;
}

export function TopBar({
  onOpenCommandPalette,
  user,
  stats,
}: TopBarProps) {
  const { theme, toggleTheme } = useTheme();
  const [wsOpen, setWsOpen] = React.useState(false);
  const [profileOpen, setProfileOpen] = React.useState(false);
  const [unreadCount, setUnreadCount] = React.useState(0);
  const [notifications, setNotifications] = React.useState<
    Array<{
      id: string;
      type: string;
      title: string;
      body: string;
      href: string | null;
      readAt: string | null;
      createdAt: string;
    }>
  >([]);

  const orgName = stats?.orgName ?? "TaRaj Global";
  const clientCount = stats?.clientCount ?? 0;
  const campaignCount = stats?.campaignCount ?? 0;
  const liveMeetingsCount = stats?.liveMeetingsCount ?? 0;

  const loadNotifications = React.useCallback(async () => {
    try {
      const res = await fetch("/api/notifications");
      if (!res.ok) return;
      const data = (await res.json()) as {
        unreadCount?: number;
        notifications?: typeof notifications;
      };
      setUnreadCount(data.unreadCount ?? 0);
      setNotifications(data.notifications ?? []);
    } catch {
      // ignore unauthenticated or transient errors
    }
  }, []);

  React.useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  const handleMarkAllRead = async () => {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    }).catch(() => null);
    setUnreadCount(0);
    setNotifications((prev) =>
      prev.map((n) => ({ ...n, readAt: n.readAt ?? new Date().toISOString() })),
    );
  };

  const handleMarkOneRead = async (id: string) => {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ notificationId: id }),
    }).catch(() => null);
    setNotifications((prev) => {
      const next = prev.map((n) =>
        n.id === id ? { ...n, readAt: n.readAt ?? new Date().toISOString() } : n,
      );
      setUnreadCount(next.filter((n) => !n.readAt).length);
      return next;
    });
  };

  return (
    <header className="surface-glass-chrome sticky top-0 z-30 flex h-14 w-full shrink-0 items-center justify-between gap-3 border-b border-border-subtle px-4 sm:px-6 lg:px-8">
      {/* Left: Workspace Switcher */}
      <div className="flex shrink-0 items-center gap-2">
        <Popover.Root open={wsOpen} onOpenChange={setWsOpen}>
          <Popover.Trigger asChild>
            <button
              type="button"
              className="flex items-center gap-2.5 rounded-control px-1.5 py-1 text-left transition-colors hover:bg-accent-soft/60 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <BrandMark size={28} />
              <div className="hidden min-w-0 sm:block">
                <div className="truncate text-[13px] font-semibold tracking-[-0.015em] text-fg-primary">
                  {orgName}
                </div>
                <div className="truncate text-[11px] leading-tight text-fg-secondary">
                  DemandFlow Connect
                </div>
              </div>
              <span className="sr-only">Switch workspace ({orgName})</span>
              <ChevronsUpDown className="hidden h-3.5 w-3.5 shrink-0 text-fg-secondary sm:block" strokeWidth={1.5} />
            </button>
          </Popover.Trigger>

          <Popover.Portal>
            <Popover.Content
              align="start"
              sideOffset={8}
              className="surface-glass z-50 w-64 rounded-card p-1.5"
            >
              <div className="px-2.5 py-1.5 text-[11px] font-semibold tracking-[0.06em] text-fg-secondary uppercase">
                Workspace
              </div>
              <Link
                href="/"
                onClick={() => setWsOpen(false)}
                className="flex w-full items-center justify-between gap-2 rounded-control px-2.5 py-2 text-left transition-colors hover:bg-accent-soft/60"
              >
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold text-fg-primary">
                    {orgName}
                  </div>
                  <div className="truncate text-[11px] text-fg-secondary">
                    {clientCount} {clientCount === 1 ? "client" : "clients"} · {campaignCount} active{" "}
                    {campaignCount === 1 ? "campaign" : "campaigns"}
                  </div>
                </div>
                <Check className="h-3.5 w-3.5 shrink-0 text-accent" strokeWidth={2} />
              </Link>
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      </div>

      {/* Centre: Global Search / Cmd+K */}
      <div className="flex min-w-0 flex-1 justify-center">
        <button
          type="button"
          onClick={onOpenCommandPalette}
          className={cn(
            "surface-neu-inset group flex h-[36px] w-full max-w-md items-center justify-between gap-2 overflow-hidden rounded-control border border-border-subtle px-3 text-left text-[13px] text-fg-secondary transition-[border-color,color] duration-150 cursor-pointer",
            "hover:border-border-default hover:text-fg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
          )}
        >
          <span className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden">
            <Search className="h-3.5 w-3.5 shrink-0 text-fg-muted group-hover:text-fg-secondary" strokeWidth={1.5} />
            <span className="truncate sm:hidden">Search…</span>
            <span className="hidden truncate sm:inline">
              Search pages, client code (1010), campaigns, or meetings…
            </span>
          </span>
          <kbd className="hidden shrink-0 rounded-sm border border-border-subtle bg-surface px-1.5 py-0.5 text-[11px] font-medium text-fg-secondary sm:inline-block">
            ⌘K
          </kbd>
        </button>
      </div>

      {/* Right: Live indicator, Theme toggle, Notifications, Profile menu, Primary Meetings CTA */}
      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        {liveMeetingsCount > 0 && (
          <Link
            href="/meetings"
            className="hidden items-center gap-2 rounded-pill border border-accent-border bg-accent-soft px-2.5 py-1 text-xs font-medium text-accent-text transition-opacity hover:opacity-90 xl:inline-flex"
          >
            <LivePulseDot tone="live" />
            <span className="tabular-nums">
              {liveMeetingsCount} live {liveMeetingsCount === 1 ? "call" : "calls"}
            </span>
          </Link>
        )}

        <Tooltip content={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"} shortcut="T">
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            onClick={toggleTheme}
            className="h-9 w-9"
          >
            {theme === "dark" ? (
              <Sun className="h-[18px] w-[18px]" strokeWidth={1.5} />
            ) : (
              <Moon className="h-[18px] w-[18px]" strokeWidth={1.5} />
            )}
          </Button>
        </Tooltip>

        {/* Notifications Popover */}
        <Popover.Root onOpenChange={(open) => open && void loadNotifications()}>
          <Popover.Trigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              className="relative h-9 w-9"
            >
              <Bell className="h-[18px] w-[18px]" strokeWidth={1.5} />
              <span className="sr-only">
                {unreadCount > 0
                  ? `Notifications (${unreadCount} unread)`
                  : "Notifications"}
              </span>
              {unreadCount > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-semibold text-accent-foreground tabular-nums"
                >
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </Button>
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content
              align="end"
              sideOffset={8}
              className="surface-glass z-50 w-80 rounded-card p-3"
            >
              <div className="mb-2 flex items-center justify-between px-1">
                <span className="text-xs font-semibold text-fg-primary">
                  Notifications {unreadCount > 0 ? `(${unreadCount})` : ""}
                </span>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={handleMarkAllRead}
                    className="text-[11px] font-medium text-accent hover:underline cursor-pointer"
                  >
                    Mark all read
                  </button>
                )}
              </div>
              <div className="max-h-80 space-y-2 overflow-y-auto">
                {notifications.length === 0 ? (
                  <p className="py-6 text-center text-xs text-fg-secondary">
                    You&apos;re all caught up — no notifications yet.
                  </p>
                ) : (
                  notifications.map((item) => {
                    const isUnread = !item.readAt;
                    const cardInner = (
                      <div
                        className={cn(
                          "rounded-control border p-2.5 transition-colors",
                          isUnread
                            ? "border-accent/40 bg-accent-soft"
                            : "border-border-subtle bg-surface opacity-85",
                        )}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs font-medium text-fg-primary">
                          <span className="truncate">{item.title}</span>
                          {isUnread && <LivePulseDot tone="live" />}
                        </div>
                        <p className="mt-0.5 text-[11px] text-fg-secondary">
                          {item.body}
                        </p>
                      </div>
                    );
                    return item.href ? (
                      <Link
                        key={item.id}
                        href={item.href}
                        onClick={() => void handleMarkOneRead(item.id)}
                        className="block"
                      >
                        {cardInner}
                      </Link>
                    ) : (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => void handleMarkOneRead(item.id)}
                        className="block w-full text-left cursor-pointer"
                      >
                        {cardInner}
                      </button>
                    );
                  })
                )}
              </div>
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>

        {/* Profile Menu */}
        {user ? (
          <Popover.Root open={profileOpen} onOpenChange={setProfileOpen}>
            <Popover.Trigger asChild>
              <button
                type="button"
                className="flex h-9 items-center gap-2 rounded-control px-1.5 transition-colors hover:bg-accent-soft/60 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <Avatar
                  name={user.name}
                  colorId={user.avatarColor}
                  size="sm"
                  online
                  decorative
                />
                <span className="hidden max-w-[110px] truncate text-xs font-medium text-fg-primary md:inline">
                  {user.name}
                </span>
                <span className="sr-only">Account profile menu for {user.name}</span>
              </button>
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Content
                align="end"
                sideOffset={8}
                className="surface-glass z-50 w-60 rounded-card p-1.5"
              >
                <div className="border-b border-border-subtle px-2.5 py-2">
                  <div className="truncate text-xs font-semibold text-fg-primary">
                    {user.name}
                  </div>
                  <div className="truncate text-[11px] text-fg-secondary">
                    {user.email}
                  </div>
                  <div className="mt-1 inline-flex rounded-pill bg-accent-soft px-2 py-0.5 text-[10px] font-medium text-accent">
                    {ROLE_META[user.role].shortLabel}
                  </div>
                </div>
                <div className="mt-1 space-y-0.5">
                  {user.role === "ADMIN" && (
                    <>
                      <Link
                        href="/settings?tab=appearance"
                        onClick={() => setProfileOpen(false)}
                        className="flex items-center gap-2 rounded-control px-2.5 py-2 text-xs font-medium text-fg-primary transition-colors hover:bg-accent-soft/60"
                      >
                        <Palette className="h-3.5 w-3.5 text-fg-secondary" strokeWidth={1.6} />
                        Appearance &amp; Dock
                      </Link>
                      <Link
                        href="/settings"
                        onClick={() => setProfileOpen(false)}
                        className="flex items-center gap-2 rounded-control px-2.5 py-2 text-xs font-medium text-fg-primary transition-colors hover:bg-accent-soft/60"
                      >
                        <Settings className="h-3.5 w-3.5 text-fg-secondary" strokeWidth={1.6} />
                        Workspace Settings
                      </Link>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => signOut({ callbackUrl: "/signin" })}
                    className="flex w-full items-center gap-2 rounded-control px-2.5 py-2 text-xs font-medium text-danger transition-colors hover:bg-danger-soft cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" strokeWidth={1.6} />
                    Sign out / Switch role
                  </button>
                </div>
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
        ) : (
          <Button asChild variant="secondary" size="sm">
            <Link href="/signin">Sign in</Link>
          </Button>
        )}

        {/* Single Primary CTA: Meetings */}
        <Button
          asChild
          size="md"
          className="h-[36px] w-[36px] gap-1.5 p-0 sm:w-auto sm:px-3.5"
        >
          <Link href="/meetings">
            <Video className="h-4 w-4" strokeWidth={1.75} />
            <span className="hidden sm:inline">Meetings</span>
            <span className="sr-only sm:hidden">Meetings</span>
          </Link>
        </Button>
      </div>
    </header>
  );
}
