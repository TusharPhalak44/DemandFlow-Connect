"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  BarChart3,
  Briefcase,
  Building2,
  Calendar,
  CalendarClock,
  CheckSquare,
  ChevronUp,
  ExternalLink,
  Globe,
  Headphones,
  LayoutDashboard,
  Megaphone,
  MoreHorizontal,
  Palette,
  Settings,
  Shield,
  SlidersHorizontal,
  Video,
} from "lucide-react";
import { useTheme } from "@/components/providers/theme-provider";
import { Sheet } from "@/components/ui/sheet";
import {
  getActiveDockItemId,
  type DockItemId,
  type ShellStats,
  type ShellUser,
} from "./dock-nav-config";
import { cn } from "@/lib/utils";

interface DockSubItem {
  id: string;
  label: string;
  description: string;
  href: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  external?: boolean;
}

interface DockEntry {
  id: DockItemId;
  group: 0 | 1 | 2;
  label: string;
  href?: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  badgeCount?: number;
  live?: boolean;
  submenu?: DockSubItem[];
}

export interface FloatingDockProps {
  user?: ShellUser | null;
  stats?: ShellStats;
}

const DOCK_SPRING = {
  type: "spring" as const,
  stiffness: 300,
  damping: 20,
};

export function FloatingDock({ user, stats }: FloatingDockProps) {
  const pathname = usePathname();
  const prefersReduced = useReducedMotion();
  const { dockMagnification, dockAutoHide, dockSize } = useTheme();

  const [hoveredIdx, setHoveredIdx] = React.useState<number | null>(null);
  const [focusedIdx, setFocusedIdx] = React.useState<number | null>(null);
  const [openSubmenuId, setOpenSubmenuId] = React.useState<DockItemId | null>(null);
  const [moreOpen, setMoreOpen] = React.useState(false);
  const [isTouch, setIsTouch] = React.useState(false);
  const [autoHideVisible, setAutoHideVisible] = React.useState(true);

  const dockContainerRef = React.useRef<HTMLDivElement | null>(null);
  const itemRefs = React.useRef<Array<HTMLElement | null>>([]);
  const submenuItemRefs = React.useRef<Array<HTMLAnchorElement | null>>([]);

  // Detect coarse pointer / touch device to disable magnification
  React.useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(pointer: coarse)");
    setIsTouch(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setIsTouch(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // Auto-hide proximity detection (desktop only)
  React.useEffect(() => {
    if (!dockAutoHide) {
      setAutoHideVisible(true);
      return;
    }
    setAutoHideVisible(false);

    const onMouseMove = (e: MouseEvent) => {
      const distFromBottom = window.innerHeight - e.clientY;
      if (distFromBottom <= 44) {
        setAutoHideVisible(true);
      } else if (distFromBottom > 120 && !openSubmenuId && focusedIdx === null) {
        setAutoHideVisible(false);
      }
    };

    window.addEventListener("mousemove", onMouseMove, { passive: true });
    return () => window.removeEventListener("mousemove", onMouseMove);
  }, [dockAutoHide, openSubmenuId, focusedIdx]);

  // Close submenu on route change
  React.useEffect(() => {
    setOpenSubmenuId(null);
    setMoreOpen(false);
  }, [pathname]);

  // Close submenu on outside click or Escape
  React.useEffect(() => {
    if (!openSubmenuId) return;

    const onPointerDown = (e: MouseEvent) => {
      if (dockContainerRef.current && !dockContainerRef.current.contains(e.target as Node)) {
        setOpenSubmenuId(null);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        const triggerIndex = entries.findIndex((it) => it.id === openSubmenuId);
        setOpenSubmenuId(null);
        if (triggerIndex >= 0) {
          itemRefs.current[triggerIndex]?.focus();
        }
      }
    };

    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  });

  const publicBookingHref = stats?.publicBookingHref ?? "/settings/meeting-types";
  const agentBookingHref = stats?.agentBookingHref ?? "/agent";
  const isExternalPublicBooking = publicBookingHref.startsWith("/meet/");

  const bookingSubmenu: DockSubItem[] = [
    {
      id: "portal",
      label: "Client Portal",
      description: "Read-only client workspace & approved MoMs",
      href: "/portal",
      icon: Shield,
      external: true,
    },
    {
      id: "agent-slot-picker",
      label: "Agent Slot Picker",
      description: "Book directly on a live campaign desk",
      href: agentBookingHref,
      icon: CalendarClock,
    },
    {
      id: "meeting-types",
      label: "Meeting Types",
      description: "Shareable booking links & embed widgets",
      href: "/settings/meeting-types",
      icon: Globe,
    },
    {
      id: "public-booking",
      label: "Public Booking",
      description: isExternalPublicBooking
        ? "External prospect booking page"
        : "Configure public profile & booking link",
      href: publicBookingHref,
      icon: Globe,
      external: true,
    },
  ];

  const systemSubmenu: DockSubItem[] = [
    {
      id: "settings",
      label: "Settings",
      description: "Team, integrations, privacy & appearance",
      href: "/settings",
      icon: Settings,
    },
    {
      id: "design-system",
      label: "Design System",
      description: "Tokens, surfaces, components & contrast",
      href: "/design-system",
      icon: Palette,
    },
  ];

  const entries: DockEntry[] =
    user?.role === "CLIENT_VIEWER"
      ? [
          {
            id: "booking-portals",
            group: 0,
            label: "Client Portal",
            href: "/portal",
            icon: Shield,
          },
          {
            id: "meetings",
            group: 1,
            label: "Meetings",
            href: "/meetings",
            icon: Video,
            live: (stats?.liveMeetingsCount ?? 0) > 0,
          },
          {
            id: "reports",
            group: 1,
            label: "Reports",
            href: "/reports",
            icon: BarChart3,
          },
        ]
      : [
          {
            id: "dashboard",
            group: 0,
            label: "Dashboard",
            href: "/",
            icon: LayoutDashboard,
          },
          {
            id: "agent",
            group: 1,
            label: "Agent Desk",
            href: "/agent",
            icon: Headphones,
          },
          {
            id: "sales",
            group: 1,
            label: "Sales Portal",
            href: "/sales",
            icon: Briefcase,
          },
          {
            id: "clients",
            group: 1,
            label: "Clients",
            href: "/clients",
            icon: Building2,
            badgeCount: stats?.clientCount,
          },
          {
            id: "campaigns",
            group: 1,
            label: "Campaigns",
            href: "/campaigns",
            icon: Megaphone,
            badgeCount: stats?.campaignCount,
          },
          {
            id: "calendar",
            group: 1,
            label: "Calendar",
            href: "/calendar",
            icon: Calendar,
          },
          {
            id: "meetings",
            group: 1,
            label: "Meetings",
            href: "/meetings",
            icon: Video,
            live: (stats?.liveMeetingsCount ?? 0) > 0,
          },
          {
            id: "follow-ups",
            group: 1,
            label: "Follow-ups",
            href: "/follow-ups",
            icon: CheckSquare,
            badgeCount: stats?.pendingFollowUpsCount,
          },
          {
            id: "reports",
            group: 1,
            label: "Reports",
            href: "/reports",
            icon: BarChart3,
          },
          {
            id: "booking-portals",
            group: 2,
            label: "Booking & Portals",
            icon: Globe,
            submenu: bookingSubmenu,
          },
          {
            id: "system",
            group: 2,
            label: "System",
            icon: SlidersHorizontal,
            submenu: systemSubmenu,
          },
        ];

  const activeDockId = getActiveDockItemId(pathname);
  const canMagnify = dockMagnification && !prefersReduced && !isTouch;

  const sizeConfig =
    dockSize === "small"
      ? { dockHeight: "h-14", tile: "h-10 w-10", icon: "h-5 w-5" }
      : dockSize === "large"
        ? { dockHeight: "h-[72px]", tile: "h-12 w-12", icon: "h-6 w-6" }
        : { dockHeight: "h-16", tile: "h-11 w-11", icon: "h-[22px] w-[22px]" };

  const getMagnification = (idx: number) => {
    if (!canMagnify || hoveredIdx === null) return { scale: 1, y: 0 };
    const dist = Math.abs(idx - hoveredIdx);
    if (dist === 0) return { scale: 1.35, y: -8 };
    if (dist === 1) return { scale: 1.15, y: -4 };
    if (dist === 2) return { scale: 1.05, y: -1.5 };
    return { scale: 1, y: 0 };
  };

  const handleDockKeyDown = (
    e: React.KeyboardEvent<HTMLElement>,
    idx: number,
    entry: DockEntry,
  ) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      const next = (idx + 1) % entries.length;
      itemRefs.current[next]?.focus();
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      const prev = (idx - 1 + entries.length) % entries.length;
      itemRefs.current[prev]?.focus();
    } else if ((e.key === "ArrowUp" || e.key === "Enter" || e.key === " ") && entry.submenu) {
      e.preventDefault();
      const willOpen = openSubmenuId !== entry.id;
      setOpenSubmenuId(willOpen ? entry.id : null);
      if (willOpen) {
        window.setTimeout(() => submenuItemRefs.current[0]?.focus(), 20);
      }
    }
  };

  const handleSubmenuKeyDown = (
    e: React.KeyboardEvent<HTMLAnchorElement>,
    subIdx: number,
    total: number,
    parentId: DockItemId,
  ) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      submenuItemRefs.current[(subIdx + 1) % total]?.focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      submenuItemRefs.current[(subIdx - 1 + total) % total]?.focus();
    } else if (e.key === "Escape") {
      e.preventDefault();
      const parentIdx = entries.findIndex((it) => it.id === parentId);
      setOpenSubmenuId(null);
      if (parentIdx >= 0) itemRefs.current[parentIdx]?.focus();
    }
  };

  const isSubItemActive = (href: string) => {
    if (href === "/settings") return pathname === "/settings";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const dockVisible = !dockAutoHide || autoHideVisible || Boolean(openSubmenuId) || focusedIdx !== null;

  // Mobile primary bar entries (< 1024px)
  const mobilePrimary =
    user?.role === "CLIENT_VIEWER"
      ? [
          { id: "portal", label: "Portal", href: "/portal", icon: Shield, active: pathname === "/portal" },
          { id: "meetings", label: "Meetings", href: "/meetings", icon: Video, active: activeDockId === "meetings" },
          { id: "reports", label: "Reports", href: "/reports", icon: BarChart3, active: activeDockId === "reports" },
        ]
      : [
          { id: "dashboard", label: "Dashboard", href: "/", icon: LayoutDashboard, active: activeDockId === "dashboard" },
          { id: "clients", label: "Clients", href: "/clients", icon: Building2, active: activeDockId === "clients" },
          { id: "campaigns", label: "Campaigns", href: "/campaigns", icon: Megaphone, active: activeDockId === "campaigns" },
          { id: "calendar", label: "Calendar", href: "/calendar", icon: Calendar, active: activeDockId === "calendar" },
          { id: "meetings", label: "Meetings", href: "/meetings", icon: Video, active: activeDockId === "meetings" },
        ];

  return (
    <>
      {/* DESKTOP FLOATING GLASS DOCK (>= 1024px) */}
      <div
        ref={dockContainerRef}
        className="pointer-events-none fixed inset-x-0 bottom-0 z-40 hidden justify-center lg:flex"
      >
        {/* Auto-hide edge sensor */}
        {dockAutoHide && !dockVisible && (
          <div
            aria-hidden="true"
            onMouseEnter={() => setAutoHideVisible(true)}
            className="pointer-events-auto fixed inset-x-0 bottom-0 h-5"
          />
        )}

        <motion.nav
          aria-label="Main"
          initial={false}
          animate={{ y: dockVisible ? 0 : 96, opacity: dockVisible ? 1 : 0 }}
          transition={prefersReduced ? { duration: 0.12 } : { duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          onMouseLeave={() => setHoveredIdx(null)}
          onFocus={() => setAutoHideVisible(true)}
          className={cn(
            "surface-dock pointer-events-auto mb-4 flex items-center gap-1 rounded-[22px] px-3",
            sizeConfig.dockHeight,
          )}
        >
          {entries.map((entry, idx) => {
            const Icon = entry.icon;
            const prevGroup = idx > 0 ? entries[idx - 1]!.group : entry.group;
            const showDivider = idx > 0 && entry.group !== prevGroup;
            const isActive = activeDockId === entry.id;
            const isSubmenuOpen = openSubmenuId === entry.id;
            const showTooltip =
              (hoveredIdx === idx || focusedIdx === idx) && !isSubmenuOpen;
            const { scale, y } = getMagnification(idx);

            const tileClasses = cn(
              "relative flex items-center justify-center rounded-[13px] transition-colors duration-150 outline-none cursor-pointer",
              "focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas",
              sizeConfig.tile,
              isActive
                ? "bg-accent-soft text-accent"
                : "text-fg-secondary hover:bg-accent-soft/60 hover:text-fg-primary",
            );

            const badgeNode =
              typeof entry.badgeCount === "number" && entry.badgeCount > 0 ? (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-1 -right-1 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-accent px-1 text-[10px] font-semibold text-accent-foreground tabular-nums"
                >
                  {entry.badgeCount > 99 ? "99+" : entry.badgeCount}
                </span>
              ) : entry.live ? (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1 right-1 flex h-2.5 w-2.5 items-center justify-center"
                >
                  <span className="animate-live-ring absolute inset-0 rounded-full bg-accent opacity-75" />
                  <span className="relative h-2 w-2 rounded-full bg-accent" />
                </span>
              ) : null;

            return (
              <React.Fragment key={entry.id}>
                {showDivider && (
                  <span
                    role="separator"
                    aria-orientation="vertical"
                    className="mx-1.5 h-7 w-px shrink-0 bg-border-default"
                  />
                )}

                <div className="relative flex flex-col items-center">
                  {/* Hover / Focus Glass Pill Tooltip */}
                  <AnimatePresence>
                    {showTooltip && (
                      <motion.div
                        role="tooltip"
                        initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 4, scale: 0.96 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 2, scale: 0.97 }}
                        transition={{ duration: prefersReduced ? 0.1 : 0.14 }}
                        className="surface-glass pointer-events-none absolute bottom-[calc(100%+16px)] z-50 whitespace-nowrap rounded-pill px-3 py-1 text-xs font-medium text-fg-primary"
                      >
                        {entry.label}
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Upward Glass Submenu Popover */}
                  <AnimatePresence>
                    {entry.submenu && isSubmenuOpen && (
                      <motion.div
                        role="menu"
                        aria-label={`${entry.label} menu`}
                        initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 6 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 4 }}
                        transition={{ duration: prefersReduced ? 0.12 : 0.16, ease: [0.22, 1, 0.36, 1] }}
                        className="surface-glass absolute bottom-[calc(100%+16px)] z-50 w-64 origin-bottom rounded-card p-1.5"
                      >
                        <div className="px-2.5 py-1.5 text-[11px] font-semibold tracking-[0.06em] text-fg-secondary uppercase">
                          {entry.label}
                        </div>
                        <div className="space-y-0.5">
                          {entry.submenu.map((sub, subIdx) => {
                            const SubIcon = sub.icon;
                            const subActive = isSubItemActive(sub.href);
                            return (
                              <Link
                                key={sub.id}
                                ref={(el) => {
                                  submenuItemRefs.current[subIdx] = el;
                                }}
                                role="menuitem"
                                href={sub.href}
                                target={sub.external ? "_blank" : undefined}
                                rel={sub.external ? "noopener noreferrer" : undefined}
                                aria-current={subActive ? "page" : undefined}
                                onClick={() => setOpenSubmenuId(null)}
                                onKeyDown={(e) =>
                                  handleSubmenuKeyDown(e, subIdx, entry.submenu!.length, entry.id)
                                }
                                className={cn(
                                  "flex items-start gap-2.5 rounded-control px-2.5 py-2 text-left transition-colors duration-150 outline-none",
                                  "focus-visible:ring-2 focus-visible:ring-accent",
                                  subActive
                                    ? "bg-accent-soft text-accent"
                                    : "text-fg-primary hover:bg-accent-soft/60",
                                )}
                              >
                                <SubIcon
                                  className={cn(
                                    "mt-0.5 h-4 w-4 shrink-0",
                                    subActive ? "text-accent" : "text-fg-secondary",
                                  )}
                                  strokeWidth={1.6}
                                />
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-1.5 text-[13px] font-medium">
                                    <span className="truncate">{sub.label}</span>
                                    {sub.external && (
                                      <>
                                        <ExternalLink
                                          aria-hidden="true"
                                          className="h-3 w-3 shrink-0 text-fg-secondary"
                                          strokeWidth={1.6}
                                        />
                                        <span className="sr-only">(opens in new tab)</span>
                                      </>
                                    )}
                                  </div>
                                  <p className="truncate text-[11px] text-fg-secondary">
                                    {sub.description}
                                  </p>
                                </div>
                              </Link>
                            );
                          })}
                        </div>
                        {/* Downward pointer arrow */}
                        <span
                          aria-hidden="true"
                          className="absolute -bottom-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 border-r border-b border-border-default bg-glass"
                        />
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Animated Dock Tile */}
                  <motion.div
                    animate={canMagnify ? { scale, y } : { scale: 1, y: 0 }}
                    transition={DOCK_SPRING}
                    onMouseEnter={() => setHoveredIdx(idx)}
                    className="relative origin-bottom"
                  >
                    {entry.submenu ? (
                      <button
                        ref={(el) => {
                          itemRefs.current[idx] = el;
                        }}
                        type="button"
                        data-dock-id={entry.id}
                        aria-label={entry.label}
                        aria-haspopup="menu"
                        aria-expanded={isSubmenuOpen}
                        data-active={isActive ? "true" : "false"}
                        onClick={() =>
                          setOpenSubmenuId((cur) => (cur === entry.id ? null : entry.id))
                        }
                        onFocus={() => setFocusedIdx(idx)}
                        onBlur={() => setFocusedIdx((cur) => (cur === idx ? null : cur))}
                        onKeyDown={(e) => handleDockKeyDown(e, idx, entry)}
                        className={tileClasses}
                      >
                        <Icon className={sizeConfig.icon} strokeWidth={1.6} />
                        <ChevronUp
                          aria-hidden="true"
                          className={cn(
                            "absolute right-1 bottom-1 h-2.5 w-2.5 transition-transform duration-150",
                            isSubmenuOpen ? "rotate-180 text-accent" : "text-fg-secondary",
                          )}
                          strokeWidth={2}
                        />
                        {badgeNode}
                      </button>
                    ) : (
                      <Link
                        ref={(el) => {
                          itemRefs.current[idx] = el;
                        }}
                        href={entry.href ?? "/"}
                        data-dock-id={entry.id}
                        aria-label={entry.label}
                        aria-current={isActive ? "page" : undefined}
                        data-active={isActive ? "true" : "false"}
                        onFocus={() => setFocusedIdx(idx)}
                        onBlur={() => setFocusedIdx((cur) => (cur === idx ? null : cur))}
                        onKeyDown={(e) => handleDockKeyDown(e, idx, entry)}
                        className={tileClasses}
                      >
                        <Icon className={sizeConfig.icon} strokeWidth={1.6} />
                        {badgeNode}
                      </Link>
                    )}
                  </motion.div>

                  {/* 4px Active Accent Dot */}
                  <span
                    aria-hidden="true"
                    className={cn(
                      "mt-1 h-1 w-1 rounded-full transition-opacity duration-150",
                      isActive ? "bg-accent opacity-100" : "opacity-0",
                    )}
                  />
                </div>
              </React.Fragment>
            );
          })}
        </motion.nav>
      </div>

      {/* MOBILE / TABLET FULL-WIDTH GLASS BOTTOM BAR (< 1024px) */}
      <nav
        aria-label="Main mobile"
        className="surface-glass-chrome fixed inset-x-0 bottom-0 z-40 flex h-16 items-center justify-around border-t border-border-subtle px-2 lg:hidden"
      >
        {mobilePrimary.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.id}
              href={item.href}
              aria-current={item.active ? "page" : undefined}
              data-mobile-dock-id={item.id}
              className={cn(
                "flex min-w-[56px] flex-col items-center justify-center gap-0.5 rounded-control px-2 py-1.5 text-[11px] font-medium transition-colors",
                item.active ? "text-accent" : "text-fg-secondary hover:text-fg-primary",
              )}
            >
              <span
                className={cn(
                  "flex h-7 w-10 items-center justify-center rounded-pill transition-colors",
                  item.active && "bg-accent-soft",
                )}
              >
                <Icon className="h-5 w-5" strokeWidth={1.6} />
              </span>
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}

        {user?.role !== "CLIENT_VIEWER" && (
          <button
            type="button"
            aria-label="More pages"
            aria-expanded={moreOpen}
            onClick={() => setMoreOpen(true)}
            className={cn(
              "flex min-w-[56px] flex-col items-center justify-center gap-0.5 rounded-control px-2 py-1.5 text-[11px] font-medium transition-colors cursor-pointer",
              moreOpen ? "text-accent" : "text-fg-secondary hover:text-fg-primary",
            )}
          >
            <span
              className={cn(
                "flex h-7 w-10 items-center justify-center rounded-pill",
                moreOpen && "bg-accent-soft",
              )}
            >
              <MoreHorizontal className="h-5 w-5" strokeWidth={1.6} />
            </span>
            <span>More</span>
          </button>
        )}
      </nav>

      {/* MOBILE "MORE" GLASS SHEET */}
      <Sheet
        open={moreOpen}
        onOpenChange={setMoreOpen}
        side="right"
        title="More Pages"
        description="Jump to any DemandFlow Connect workspace area."
      >
        <div className="space-y-5 pb-6">
          <div>
            <div className="mb-2 text-[11px] font-semibold tracking-[0.06em] text-fg-secondary uppercase">
              Operations
            </div>
            <div className="space-y-1">
              {[
                { label: "Agent Desk", href: "/agent", icon: Headphones },
                { label: "Sales Portal", href: "/sales", icon: Briefcase },
                { label: "Follow-ups", href: "/follow-ups", icon: CheckSquare },
                { label: "Reports", href: "/reports", icon: BarChart3 },
              ].map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMoreOpen(false)}
                    className={cn(
                      "flex h-10 items-center gap-3 rounded-control px-3 text-sm font-medium transition-colors",
                      active
                        ? "surface-neu-inset text-accent"
                        : "text-fg-primary hover:bg-accent-soft/60",
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" strokeWidth={1.6} />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>

          <div>
            <div className="mb-2 text-[11px] font-semibold tracking-[0.06em] text-fg-secondary uppercase">
              Booking &amp; Portals
            </div>
            <div className="space-y-1">
              {bookingSubmenu.map((item) => {
                const Icon = item.icon;
                const active = isSubItemActive(item.href);
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    target={item.external ? "_blank" : undefined}
                    rel={item.external ? "noopener noreferrer" : undefined}
                    onClick={() => setMoreOpen(false)}
                    className={cn(
                      "flex h-10 items-center justify-between gap-3 rounded-control px-3 text-sm font-medium transition-colors",
                      active
                        ? "surface-neu-inset text-accent"
                        : "text-fg-primary hover:bg-accent-soft/60",
                    )}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="h-4 w-4 shrink-0" strokeWidth={1.6} />
                      <span>{item.label}</span>
                    </span>
                    {item.external && (
                      <ExternalLink className="h-3.5 w-3.5 text-fg-secondary" strokeWidth={1.6} />
                    )}
                  </Link>
                );
              })}
            </div>
          </div>

          <div>
            <div className="mb-2 text-[11px] font-semibold tracking-[0.06em] text-fg-secondary uppercase">
              System
            </div>
            <div className="space-y-1">
              {systemSubmenu.map((item) => {
                const Icon = item.icon;
                const active = isSubItemActive(item.href);
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    onClick={() => setMoreOpen(false)}
                    className={cn(
                      "flex h-10 items-center gap-3 rounded-control px-3 text-sm font-medium transition-colors",
                      active
                        ? "surface-neu-inset text-accent"
                        : "text-fg-primary hover:bg-accent-soft/60",
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" strokeWidth={1.6} />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      </Sheet>
    </>
  );
}
