import { describe, expect, it } from "vitest";
import { buildBookingIcs } from "./ics";

describe("RFC 5545 .ics invite generator", () => {
  const baseInput = {
    bookingId: "11111111-2222-3333-4444-555555555555",
    startAtUtc: new Date("2026-12-10T09:30:00Z"),
    endAtUtc: new Date("2026-12-10T10:00:00Z"),
    summary: "1010-02 · VantaScale Cloud — Vikram Malhotra",
    description: "Booked via DemandFlow Connect.\nOne Platform. Every Meeting. Every Opportunity.",
    location: "http://localhost:3000/m/dfc-1010-02-111111",
    organizerName: "Arjun Mehta",
    organizerEmail: "arjun.mehta@tarajglobal.io",
    attendeeName: "Vikram Malhotra",
    attendeeEmail: "vikram@kinetixcloud.io",
    nowUtc: new Date("2026-12-08T08:00:00Z"),
  };

  it("generates a valid REQUEST invite with UTC timestamps and CRLF line endings", () => {
    const ics = buildBookingIcs({ ...baseInput, method: "REQUEST", sequence: 0 });
    expect(ics).toContain("BEGIN:VCALENDAR\r\n");
    expect(ics).toContain("METHOD:REQUEST\r\n");
    expect(ics).toContain("STATUS:CONFIRMED\r\n");
    expect(ics).toContain("SEQUENCE:0\r\n");
    expect(ics).toContain("DTSTART:20261210T093000Z\r\n");
    expect(ics).toContain("DTEND:20261210T100000Z\r\n");
    expect(ics).toContain("UID:booking-11111111-2222-3333-4444-555555555555@demandflowconnect.tarajglobal.io");
    expect(ics).toContain("ATTENDEE;CN=Vikram Malhotra;ROLE=REQ-PARTICIPANT;RSVP=TRUE:mailto:vikram@kinetixcloud.io");
    expect(ics).toContain("END:VCALENDAR\r\n");
  });

  it("increments SEQUENCE on reschedule and sets METHOD:CANCEL on cancellation", () => {
    const rescheduled = buildBookingIcs({ ...baseInput, method: "REQUEST", sequence: 2 });
    expect(rescheduled).toContain("SEQUENCE:2\r\n");

    const cancelled = buildBookingIcs({ ...baseInput, method: "CANCEL", sequence: 3 });
    expect(cancelled).toContain("METHOD:CANCEL\r\n");
    expect(cancelled).toContain("STATUS:CANCELLED\r\n");
    expect(cancelled).toContain("SEQUENCE:3\r\n");
  });
});
