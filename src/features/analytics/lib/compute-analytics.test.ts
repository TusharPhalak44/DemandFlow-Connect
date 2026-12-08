import { describe, expect, it } from "vitest";
import {
  buildAnalyticsCsv,
  computeAnalyticsReport,
  escapeCsvCell,
  type AnalyticsBookingRecord,
} from "./compute-analytics";

describe("Analytics Computation & CSV Export Safety", () => {
  const sampleBookings: AnalyticsBookingRecord[] = [
    {
      id: "b1",
      status: "COMPLETED",
      createdAt: new Date("2026-12-01T08:00:00.000Z"),
      startAt: new Date("2026-12-02T08:00:00.000Z"), // 24h lead time, Wed 13:30 IST
      clientId: "c1",
      clientLabel: "1010 · VantaScale",
      campaignId: "camp1",
      campaignLabel: "1010-02 · Enterprise Demo",
      repId: "rep1",
      repLabel: "Arjun Mehta",
      agentId: "ag1",
      agentLabel: "Rohan Verma",
      hasQualifiedConversion: true,
    },
    {
      id: "b2",
      status: "NO_SHOW",
      createdAt: new Date("2026-12-01T10:00:00.000Z"),
      startAt: new Date("2026-12-03T10:00:00.000Z"), // 48h lead time, Thu 15:30 IST
      clientId: "c1",
      clientLabel: "1010 · VantaScale",
      campaignId: "camp1",
      campaignLabel: "1010-02 · Enterprise Demo",
      repId: "rep1",
      repLabel: "Arjun Mehta",
      agentId: "ag1",
      agentLabel: "Rohan Verma",
      hasQualifiedConversion: false,
    },
    {
      id: "b3",
      status: "COMPLETED",
      createdAt: new Date("2026-12-02T06:00:00.000Z"),
      startAt: new Date("2026-12-02T12:00:00.000Z"), // 6h lead time
      clientId: "c2",
      clientLabel: "1024 · Solstice",
      campaignId: "camp2",
      campaignLabel: "1024-01 · FinTech Discovery",
      repId: "rep2",
      repLabel: "Priya Nair",
      agentId: null,
      agentLabel: "Self-Booked (Public)",
      hasQualifiedConversion: false,
    },
    {
      id: "b4",
      status: "CANCELLED",
      createdAt: new Date("2026-12-02T08:00:00.000Z"),
      startAt: new Date("2026-12-03T08:00:00.000Z"), // 24h lead time
      clientId: "c2",
      clientLabel: "1024 · Solstice",
      campaignId: "camp2",
      campaignLabel: "1024-01 · FinTech Discovery",
      repId: "rep2",
      repLabel: "Priya Nair",
      agentId: null,
      agentLabel: "Self-Booked (Public)",
      hasQualifiedConversion: false,
    },
  ];

  it("computes booked, held, no-show, show rate, conversion, lead time and busiest slots", () => {
    const report = computeAnalyticsReport(sampleBookings, "Asia/Kolkata");

    expect(report.summary.booked).toBe(4);
    expect(report.summary.held).toBe(2);
    expect(report.summary.noShow).toBe(1);
    expect(report.summary.cancelled).toBe(1);
    // Show rate = 2 / (2 + 1) = 66.7%
    expect(report.summary.showRatePct).toBe(66.7);
    // Conversion rate = 2 completed / 3 non-cancelled = 66.7%
    expect(report.summary.conversionRatePct).toBe(66.7);
    // Lead times: 24, 48, 6, 24 -> avg 25.5, median 24
    expect(report.summary.avgLeadTimeHours).toBe(25.5);
    expect(report.summary.medianLeadTimeHours).toBe(24);

    expect(report.byClient).toHaveLength(2);
    expect(report.byRep).toHaveLength(2);
    expect(report.byAgent).toHaveLength(2);
    expect(report.topSlots.length).toBeGreaterThan(0);
  });

  it("neutralizes spreadsheet formula injection in CSV export", () => {
    expect(escapeCsvCell("=CMD|' /C calc'!A0")).toBe("'=CMD|' /C calc'!A0");
    expect(escapeCsvCell("+SUM(A1:A5)")).toBe("'+SUM(A1:A5)");
    expect(escapeCsvCell("-1+1")).toBe("'-1+1");
    expect(escapeCsvCell("@import")).toBe("'@import");
    expect(escapeCsvCell('Acme, "Cloud"')).toBe('"Acme, ""Cloud"""');

    const report = computeAnalyticsReport(sampleBookings, "Asia/Kolkata");
    const csv = buildAnalyticsCsv(report);
    expect(csv).toContain("Dimension,Name,Booked,Held,No-Show");
    expect(csv).toContain("Client,1010 · VantaScale,2,1,1,0,50,50,36");
  });
});
