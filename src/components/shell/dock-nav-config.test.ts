import { describe, expect, it } from "vitest";
import {
  DOCK_ORDER,
  getActiveDockItemId,
  getDockRouteIndex,
  isDetailRoute,
} from "./dock-nav-config";

describe("Floating Dock Navigation Config & Route Transitions", () => {
  it("highlights the exact dock tile for top-level routes and parent tiles for detail/sub routes", () => {
    expect(getActiveDockItemId("/")).toBe("dashboard");
    expect(getActiveDockItemId("/agent")).toBe("agent");
    expect(getActiveDockItemId("/sales")).toBe("sales");
    expect(getActiveDockItemId("/sales/contacts/123")).toBe("sales");
    expect(getActiveDockItemId("/clients")).toBe("clients");
    expect(getActiveDockItemId("/clients/abc-123")).toBe("clients");
    expect(getActiveDockItemId("/campaigns")).toBe("campaigns");
    expect(getActiveDockItemId("/campaigns/camp-9")).toBe("campaigns");
    expect(getActiveDockItemId("/calendar")).toBe("calendar");
    expect(getActiveDockItemId("/meetings")).toBe("meetings");
    expect(getActiveDockItemId("/room/bk-1")).toBe("meetings");
    expect(getActiveDockItemId("/follow-ups")).toBe("follow-ups");
    expect(getActiveDockItemId("/reports")).toBe("reports");
    expect(getActiveDockItemId("/portal")).toBe("booking-portals");
    expect(getActiveDockItemId("/book/1010-02-x7k2p")).toBe("booking-portals");
    expect(getActiveDockItemId("/settings/meeting-types")).toBe("booking-portals");
    expect(getActiveDockItemId("/meet/arjun-mehta/discovery-30")).toBe("booking-portals");
    expect(getActiveDockItemId("/settings")).toBe("system");
    expect(getActiveDockItemId("/design-system")).toBe("system");
  });

  it("maintains strict left-to-right dock ordering for shared-axis horizontal transitions", () => {
    expect(DOCK_ORDER).toHaveLength(11);
    expect(getDockRouteIndex("/")).toBe(0);
    expect(getDockRouteIndex("/clients")).toBeGreaterThan(getDockRouteIndex("/sales"));
    expect(getDockRouteIndex("/calendar")).toBeGreaterThan(getDockRouteIndex("/campaigns"));
    expect(getDockRouteIndex("/settings")).toBe(DOCK_ORDER.length - 1);
  });

  it("identifies detail routes for vertical slide-up drill-in transitions", () => {
    expect(isDetailRoute("/clients/21810a18-65ab-4642-b046-37cf062cc053")).toBe(true);
    expect(isDetailRoute("/campaigns/904e2cd9-2498-4659-a0cc-e08b6f15bfd9")).toBe(true);
    expect(isDetailRoute("/sales/contacts/abc")).toBe(true);
    expect(isDetailRoute("/room/bk-123")).toBe(true);
    expect(isDetailRoute("/book/1010-02")).toBe(true);

    expect(isDetailRoute("/")).toBe(false);
    expect(isDetailRoute("/clients")).toBe(false);
    expect(isDetailRoute("/campaigns")).toBe(false);
    expect(isDetailRoute("/settings")).toBe(false);
  });
});
