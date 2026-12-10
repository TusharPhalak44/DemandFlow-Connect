"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import * as Popover from "@radix-ui/react-popover";
import {
  BarChart3,
  Briefcase,
  Building2,
  Calendar,
  CalendarClock,
  Check,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  Globe,
  Headphones,
  LayoutDashboard,
  Lock,
  LogOut,
  Megaphone,
  Palette,
  Settings,
  Shield,
  Video,
} from "lucide-react";
import { signOut } from "next-auth/react";
import { cn } from "@/lib/utils";
import { BrandMark } from "./brand-mark";
import { Tooltip } from "@/components/ui/tooltip";
import { Avatar } from "@/components/ui/avatar";
import { ROLE_META, type AppRole } from "@/features/auth/lib/roles";
import type { CampaignColorId } from "@/lib/tokens";

export interface ShellUser {
  name: string;
  email: string;
  role: AppRole;
  avatarColor: CampaignColorId;
}

export interface ShellStats {
  orgName: string;
  clientCount: number;
  campaignCount: number;
  liveMeetingsCount: number;
  publicBookingHref: string;
  agentBookingHref: string;
}

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  badge?: string;
  live?: boolean;
  shortcut?: string;
}

const CLIENT_VIEWER_NAV: NavItem[] = [
  { label: "Client Portal", href: "/portal", icon: Shield },
  { label: "Reports", href: "/reports", icon: BarChart3 },
  { label: "Calendar", href: "/calendar", icon: Calendar },
];

const SYSTEM_NAV: NavItem[] = [
  ...(process.env.NODE_ENV !== "production"
    ? [{ label: "Design System", href: "/design-system", icon: Palette }]
    : []),
  { label: "Settings", href: "/settings", icon: Settings },
];

export interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  onNavigate?: () => void;
  mobile?: boolean;
  user?: ShellUser | null;
  stats?: ShellStats;
}

export function Sidebar({
  collapsed,
  onToggleCollapse,
  onNavigate,
  mobile = false,
  user,
  stats,
}: SidebarProps) {
  const pathname = usePathname();
  const [wsOpen, setWsOpen] = React.useState(false);

  const orgName = stats?.orgName ?? "TaRaj Global";
  const clientCount = stats?.clientCount ?? 0;
  const campaignCount = stats?.campaignCount ?? 0;
  const liveMeetingsCount = stats?.liveMeetingsCount ?? 0;
  const publicBookingHref = stats?.publicBookingHref ?? "/settings/meeting-types";
  const agentBookingHref = stats?.agentBookingHref ?? "/agent";

  const primaryNav: NavItem[] = [
    { label: "Dashboard", href: "/", icon: LayoutDashboard, shortcut: "G D" },
    { label: "Agent Desk", href: "/agent", icon: Headphones, shortcut: "G A" },
    { label: "Sales Portal", href: "/sales", icon: Briefcase, shortcut: "G S" },
    {
      label: "Clients",
      href: "/clients",
      icon: Building2,
      badge: clientCount > 0 ? String(clientCount) : undefined,
      shortcut: "G L",
    },
    {
      label: "Campaigns",
      href: "/campaigns",
      icon: Megaphone,
      badge: campaignCount > 0 ? String(campaignCount) : undefined,
      shortcut: "G P",
    },
    { label: "Calendar", href: "/calendar", icon: Calendar, shortcut: "G C" },
    {
      label: "Meetings",
      href: "/meetings",
      icon: Video,
      live: liveMeetingsCount > 0,
      shortcut: "G M",
    },
    { label: "Follow-ups", href: "/follow-ups", icon: CheckSquare, shortcut: "G F" },
    { label: "Reports", href: "/reports", icon: BarChart3, shortcut: "G R" },
  ];

  const surfaceNav: NavItem[] = [
    { label: "Client Portal", href: "/portal", icon: Shield },
    ...(agentBookingHref !== "/agent"
      ? [{ label: "Agent Slot Picker", href: agentBookingHref, icon: CalendarClock }]
      : []),
    { label: "Meeting Types", href: "/settings/meeting-types", icon: Globe },
    ...(publicBookingHref !== "/settings/meeting-types"
      ? [{ label: "Public Booking", href: publicBookingHref, icon: Globe }]
      : []),
  ];

  const isCompact = collapsed && !mobile;

  const renderLink = (item: NavItem) => {
    const Icon = item.icon;
    const isActive =
      item.href === "/" || item.href === "/settings"
        ? pathname === item.href
        : pathname === item.href || pathname.startsWith(`${item.href}/`);

    const linkNode = (
      <Link
        key={item.href}
        href={item.href}
        onClick={onNavigate}
        aria-current={isActive ? "page" : undefined}
        className={cn(
          "group relative flex h-9 items-center gap-2.5 rounded-control px-2.5 text-[13px] font-medium transition-all duration-150",
          isCompact && "justify-center px-0",
          isActive
            ? "bg-accent-soft text-fg-primary shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06),0_0_20px_-6px_var(--accent-glow)]"
            : "text-fg-secondary hover:bg-subtle/75 hover:text-fg-primary",
        )}
      >
        {isActive && (
          <span
            aria-hidden="true"
            className="absolute top-1.5 bottom-1.5 left-0 w-[2.5px] rounded-r-full bg-accent shadow-[0_0_10px_var(--accent)]"
          />
        )}
        <Icon
          strokeWidth={1.5}
          className={cn(
            "h-[18px] w-[18px] shrink-0 transition-colors",
            isActive ? "text-accent" : "text-fg-tertiary group-hover:text-fg-primary",
          )}
        />
        {!isCompact && (
          <>
            <span className="min-w-0 flex-1 truncate">{item.label}</span>
            {item.live && (
              <span className="flex items-center gap-1 rounded-pill bg-live-soft px-1.5 py-0.5 text-[10px] font-semibold text-live">
                <span className="h-1.5 w-1.5 rounded-full bg-live" />
                Live
              </span>
            )}
            {item.href === "/settings" && user && user.role !== "ADMIN" && (
              <Lock className="h-3.5 w-3.5 shrink-0 text-fg-tertiary" strokeWidth={1.5} />
            )}
            {item.badge && !item.live && (
              <span className="font-mono text-[11px] text-fg-tertiary tabular-nums">
                {item.badge}
              </span>
            )}
          </>
        )}
      </Link>
    );

    if (isCompact) {
      return (
        <Tooltip key={item.href} content={item.label} shortcut={item.shortcut} side="right">
          {linkNode}
        </Tooltip>
      );
    }

    return linkNode;
  };

  return (
    <aside
      className={cn(
        "surface-glass-chrome flex h-full flex-col border-r border-border-default transition-[width] duration-200 ease-out",
        mobile ? "w-full" : isCompact ? "w-[68px]" : "w-[244px]",
      )}
    >
      {/* Workspace Switcher */}
      <div className="flex h-14 shrink-0 items-center border-b border-border-subtle px-3">
        <Popover.Root open={wsOpen} onOpenChange={setWsOpen}>
          <Popover.Trigger asChild>
            <button
              type="button"
              className={cn(
                "flex w-full items-center gap-2.5 rounded-control p-1.5 text-left transition-colors hover:bg-subtle cursor-pointer",
                isCompact && "justify-center p-1",
              )}
            >
              <BrandMark size={28} />
              {!isCompact && (
                <>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13px] font-semibold tracking-[-0.015em] text-fg-primary">
                      {orgName}
                    </div>
                    <div className="truncate text-[11px] text-fg-tertiary">
                      DemandFlow Connect
                    </div>
                  </div>
                  <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-fg-tertiary" strokeWidth={1.5} />
                </>
              )}
            </button>
          </Popover.Trigger>

          <Popover.Portal>
            <Popover.Content
              align="start"
              sideOffset={8}
              className="surface-glass z-50 w-60 rounded-card border border-border-default p-1.5"
            >
              <div className="px-2 py-1.5 text-[11px] font-medium text-fg-tertiary">
                Workspace
              </div>
              <button
                type="button"
                onClick={() => setWsOpen(false)}
                className="flex w-full items-center justify-between gap-2 rounded-control px-2.5 py-2 text-left transition-colors hover:bg-subtle cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="truncate text-xs font-medium text-fg-primary">
                    {orgName}
                  </div>
                  <div className="truncate text-[11px] text-fg-tertiary">
                    {clientCount} {clientCount === 1 ? "client" : "clients"} · {campaignCount} active{" "}
                    {campaignCount === 1 ? "campaign" : "campaigns"}
                  </div>
                </div>
                <Check className="h-3.5 w-3.5 shrink-0 text-accent" strokeWidth={2} />
              </button>
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      </div>

      {/* Navigation */}
      <nav aria-label="Primary navigation" className="flex-1 space-y-5 overflow-y-auto px-2.5 py-4">
        {user?.role === "CLIENT_VIEWER" ? (
          <div className="space-y-0.5">
            {!isCompact && (
              <div className="px-2.5 pb-1.5 text-[10px] font-semibold tracking-wider text-fg-tertiary uppercase">
                Client Portal
              </div>
            )}
            {CLIENT_VIEWER_NAV.map(renderLink)}
          </div>
        ) : (
          <>
            <div className="space-y-0.5">
              {!isCompact && (
                <div className="px-2.5 pb-1.5 text-[10px] font-semibold tracking-wider text-fg-tertiary uppercase">
                  Operations
                </div>
              )}
              {primaryNav.map(renderLink)}
            </div>

            <div className="space-y-0.5">
              {!isCompact && (
                <div className="px-2.5 pb-1.5 text-[10px] font-semibold tracking-wider text-fg-tertiary uppercase">
                  Booking &amp; Portals
                </div>
              )}
              {surfaceNav.map(renderLink)}
            </div>

            <div className="space-y-0.5">
              {!isCompact && (
                <div className="px-2.5 pb-1.5 text-[10px] font-semibold tracking-wider text-fg-tertiary uppercase">
                  System
                </div>
              )}
              {SYSTEM_NAV.map(renderLink)}
            </div>
          </>
        )}
      </nav>

      {/* Footer user + sign out + collapse toggle */}
      <div className="shrink-0 border-t border-border-subtle p-2.5">
        <div className={cn("flex items-center gap-2", isCompact ? "flex-col" : "justify-between")}>
          <div className={cn("flex min-w-0 items-center gap-2.5 px-1", isCompact && "px-0")}>
            <Avatar
              name={user?.name ?? "Guest"}
              colorId={user?.avatarColor ?? 1}
              size="sm"
              online={Boolean(user)}
            />
            {!isCompact && (
              <div className="min-w-0">
                <div className="truncate text-xs font-medium text-fg-primary">
                  {user?.name ?? "Guest Preview"}
                </div>
                <div className="truncate text-[11px] text-fg-tertiary">
                  {user ? ROLE_META[user.role].shortLabel : "Not signed in"}
                </div>
              </div>
            )}
          </div>

          <div className={cn("flex shrink-0 items-center gap-1", isCompact && "flex-col")}>
            {user ? (
              <Tooltip content="Sign out / Switch role" side="right">
                <button
                  type="button"
                  aria-label="Sign out"
                  onClick={() => signOut({ callbackUrl: "/signin" })}
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-control text-fg-tertiary transition-colors hover:bg-subtle hover:text-fg-primary cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" strokeWidth={1.5} />
                </button>
              </Tooltip>
            ) : (
              <Link
                href="/signin"
                className="rounded-control bg-accent-soft px-2 py-1 text-[11px] font-medium text-accent hover:opacity-90"
              >
                Sign in
              </Link>
            )}

            {!mobile && (
              <Tooltip content={isCompact ? "Expand sidebar" : "Collapse sidebar"} shortcut="[" side="right">
                <button
                  type="button"
                  aria-label={isCompact ? "Expand sidebar" : "Collapse sidebar"}
                  onClick={onToggleCollapse}
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-control text-fg-tertiary transition-colors hover:bg-subtle hover:text-fg-primary cursor-pointer"
                >
                  {isCompact ? (
                    <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
                  ) : (
                    <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
                  )}
                </button>
              </Tooltip>
            )}
          </div>
        </div>
      </div>
    </aside>
  );
}
