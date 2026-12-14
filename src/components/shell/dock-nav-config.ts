import type { AppRole } from "@/features/auth/lib/roles";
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
  pendingFollowUpsCount?: number;
  publicBookingHref?: string;
  agentBookingHref?: string;
}

export type DockItemId =
  | "dashboard"
  | "agent"
  | "sales"
  | "clients"
  | "campaigns"
  | "calendar"
  | "meetings"
  | "follow-ups"
  | "reports"
  | "booking-portals"
  | "system";

export const DOCK_ORDER: readonly DockItemId[] = [
  "dashboard",
  "agent",
  "sales",
  "clients",
  "campaigns",
  "calendar",
  "meetings",
  "follow-ups",
  "reports",
  "booking-portals",
  "system",
] as const;

/**
 * Resolves which top-level dock tile should be highlighted for any pathname.
 * Detail routes automatically highlight their parent dock tile.
 */
export function getActiveDockItemId(pathname: string): DockItemId | null {
  if (pathname === "/") return "dashboard";
  if (pathname === "/agent" || pathname.startsWith("/agent/")) return "agent";
  if (pathname === "/sales" || pathname.startsWith("/sales/")) return "sales";
  if (pathname === "/clients" || pathname.startsWith("/clients/")) return "clients";
  if (pathname === "/campaigns" || pathname.startsWith("/campaigns/")) return "campaigns";
  if (pathname === "/calendar" || pathname.startsWith("/calendar/")) return "calendar";
  if (
    pathname === "/meetings" ||
    pathname.startsWith("/meetings/") ||
    pathname.startsWith("/room/")
  ) {
    return "meetings";
  }
  if (pathname === "/follow-ups" || pathname.startsWith("/follow-ups/")) return "follow-ups";
  if (pathname === "/reports" || pathname.startsWith("/reports/")) return "reports";
  if (
    pathname === "/portal" ||
    pathname.startsWith("/portal/") ||
    pathname.startsWith("/book/") ||
    pathname === "/settings/meeting-types" ||
    pathname.startsWith("/settings/meeting-types/") ||
    pathname.startsWith("/meet/")
  ) {
    return "booking-portals";
  }
  if (
    pathname === "/settings" ||
    pathname.startsWith("/settings/") ||
    pathname === "/design-system" ||
    pathname.startsWith("/design-system/")
  ) {
    return "system";
  }
  return null;
}

/**
 * Returns the left-to-right index along the dock for shared-axis horizontal transitions.
 */
export function getDockRouteIndex(pathname: string): number {
  const id = getActiveDockItemId(pathname);
  if (!id) return 0;
  const idx = DOCK_ORDER.indexOf(id);
  return idx === -1 ? 0 : idx;
}

/**
 * Identifies detail pages (e.g. /clients/:id, /campaigns/:id, /sales/contacts/:id, /room/:id, /book/:slug)
 * so transitions use the vertical slide-up/down drill-in motion instead of horizontal shared-axis.
 */
export function isDetailRoute(pathname: string): boolean {
  return (
    /^\/clients\/[^/]+$/.test(pathname) ||
    /^\/campaigns\/[^/]+$/.test(pathname) ||
    /^\/sales\/contacts\/[^/]+$/.test(pathname) ||
    /^\/room\/[^/]+$/.test(pathname) ||
    /^\/book\/[^/]+$/.test(pathname)
  );
}
