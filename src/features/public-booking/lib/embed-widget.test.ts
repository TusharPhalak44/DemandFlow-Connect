import { describe, expect, it } from "vitest";
import {
  buildBookedPostMessage,
  buildInlineIframeSnippet,
  buildPopupButtonSnippet,
  buildPostMessageListenerSnippet,
  buildPublicBookingUrl,
  isDemandFlowBookedMessage,
} from "./embed-snippets";
import {
  buildGoogleCalendarAddUrl,
  buildOutlookCalendarAddUrl,
} from "./calendar-links";

describe("Embeddable widget snippets, postMessage events, and Add-to-Calendar links", () => {
  it("generates inline iframe embed snippet with ?embed=true and theme parameter", () => {
    const snippet = buildInlineIframeSnippet({
      baseUrl: "https://connect.tarajglobal.io/",
      username: "arjun-mehta",
      meetingTypeSlug: "discovery-30",
      meetingTypeName: "30-Min Discovery Call",
      theme: "dark",
    });

    expect(snippet).toContain(
      'src="https://connect.tarajglobal.io/meet/arjun-mehta/discovery-30?embed=true&theme=dark"',
    );
    expect(snippet).toContain("<iframe");
    expect(snippet).toContain('loading="lazy"');
  });

  it("generates popup button snippet pointing to /embed.js and data-demandflow-book", () => {
    const snippet = buildPopupButtonSnippet({
      baseUrl: "https://connect.tarajglobal.io",
      username: "arjun-mehta",
      meetingTypeSlug: "discovery-30",
      buttonLabel: "Schedule a Discovery Call",
    });

    expect(snippet).toContain('data-demandflow-book="arjun-mehta/discovery-30"');
    expect(snippet).toContain('<script src="https://connect.tarajglobal.io/embed.js" async></script>');
    expect(snippet).toContain("Schedule a Discovery Call");
  });

  it("builds and validates postMessage 'booked' event payloads for host pages", () => {
    const msg = buildBookedPostMessage({
      bookingId: "bk-777",
      username: "arjun-mehta",
      meetingTypeSlug: "discovery-30",
      meetingTypeName: "30-Min Discovery Call",
      startAt: "2026-12-10T09:00:00.000Z",
      endAt: "2026-12-10T09:30:00.000Z",
      prospectName: "Sara Chen",
      prospectEmail: "sara@northstar.io",
      manageUrl: "https://connect.tarajglobal.io/booking/manage/abc",
    });

    expect(isDemandFlowBookedMessage(msg)).toBe(true);
    expect(isDemandFlowBookedMessage({ source: "other", type: "booked" })).toBe(false);
    expect(buildPostMessageListenerSnippet()).toContain('event.data.type === "booked"');
    expect(buildPublicBookingUrl("https://a.io/", "arjun-mehta", "discovery-30")).toBe(
      "https://a.io/meet/arjun-mehta/discovery-30",
    );
  });

  it("generates valid Google Calendar and Outlook Web deep links", () => {
    const input = {
      title: "30-Min Discovery Call — Arjun Mehta",
      description: "Booked via DemandFlow Connect",
      location: "Google Meet",
      startAtUtc: new Date("2026-12-10T09:00:00Z"),
      endAtUtc: new Date("2026-12-10T09:30:00Z"),
    };

    const gcal = buildGoogleCalendarAddUrl(input);
    expect(gcal).toContain("https://calendar.google.com/calendar/render?");
    expect(gcal).toContain("dates=20261210T090000Z%2F20261210T093000Z");

    const outlook = buildOutlookCalendarAddUrl(input);
    expect(outlook).toContain("https://outlook.live.com/calendar/0/deeplink/compose?");
    expect(outlook).toContain("startdt=2026-12-10T09%3A00%3A00.000Z");
  });
});
