import { formatInTimeZone } from "date-fns-tz";

export interface AnalyticsBookingRecord {
  id: string;
  status: string;
  createdAt: Date;
  startAt: Date;
  clientId: string | null;
  clientLabel: string;
  campaignId: string | null;
  campaignLabel: string;
  repId: string;
  repLabel: string;
  agentId: string | null;
  agentLabel: string;
  hasQualifiedConversion: boolean;
}

export interface AnalyticsMetricBucket {
  id: string;
  label: string;
  booked: number;
  held: number;
  noShow: number;
  cancelled: number;
  upcoming: number;
  converted: number;
  showRatePct: number;
  conversionRatePct: number;
  avgLeadTimeHours: number;
}

export interface BusiestSlotCell {
  dayIndex: number; // 0 = Mon .. 6 = Sun
  dayLabel: string;
  hour: number; // 0..23
  count: number;
}

export interface AnalyticsReport {
  summary: {
    booked: number;
    held: number;
    noShow: number;
    cancelled: number;
    upcoming: number;
    converted: number;
    showRatePct: number;
    conversionRatePct: number;
    avgLeadTimeHours: number;
    medianLeadTimeHours: number;
  };
  byClient: AnalyticsMetricBucket[];
  byCampaign: AnalyticsMetricBucket[];
  byRep: AnalyticsMetricBucket[];
  byAgent: AnalyticsMetricBucket[];
  busiestSlots: BusiestSlotCell[];
  topSlots: Array<{ label: string; count: number }>;
}

const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function computeLeadHours(createdAt: Date, startAt: Date): number {
  const diffMs = startAt.getTime() - createdAt.getTime();
  return Math.max(0, diffMs / 3_600_000);
}

function computeMedian(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return ((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2;
  }
  return sorted[mid] ?? 0;
}

function aggregateBucket(
  id: string,
  label: string,
  rows: AnalyticsBookingRecord[],
): AnalyticsMetricBucket {
  let held = 0;
  let noShow = 0;
  let cancelled = 0;
  let upcoming = 0;
  let converted = 0;
  const leadHours: number[] = [];

  for (const r of rows) {
    leadHours.push(computeLeadHours(r.createdAt, r.startAt));
    if (r.status === "COMPLETED" || r.status === "IN_PROGRESS") {
      held += 1;
    } else if (r.status === "NO_SHOW") {
      noShow += 1;
    } else if (r.status === "CANCELLED") {
      cancelled += 1;
    } else {
      upcoming += 1;
    }

    if (r.hasQualifiedConversion || r.status === "COMPLETED") {
      converted += 1;
    }
  }

  const booked = rows.length;
  const concluded = held + noShow;
  const nonCancelled = Math.max(0, booked - cancelled);
  const showRatePct = concluded > 0 ? round1((held / concluded) * 100) : 0;
  const conversionRatePct =
    nonCancelled > 0 ? round1((converted / nonCancelled) * 100) : 0;
  const avgLeadTimeHours =
    leadHours.length > 0
      ? round1(leadHours.reduce((a, b) => a + b, 0) / leadHours.length)
      : 0;

  return {
    id,
    label,
    booked,
    held,
    noShow,
    cancelled,
    upcoming,
    converted,
    showRatePct,
    conversionRatePct,
    avgLeadTimeHours,
  };
}

function groupByDimension(
  rows: AnalyticsBookingRecord[],
  keyFn: (r: AnalyticsBookingRecord) => { id: string; label: string },
): AnalyticsMetricBucket[] {
  const groups = new Map<
    string,
    { label: string; rows: AnalyticsBookingRecord[] }
  >();
  for (const row of rows) {
    const { id, label } = keyFn(row);
    const existing = groups.get(id);
    if (existing) {
      existing.rows.push(row);
    } else {
      groups.set(id, { label, rows: [row] });
    }
  }
  return Array.from(groups.entries())
    .map(([id, g]) => aggregateBucket(id, g.label, g.rows))
    .sort((a, b) => b.booked - a.booked || a.label.localeCompare(b.label));
}

export function computeAnalyticsReport(
  rows: AnalyticsBookingRecord[],
  viewerTimezone = "Asia/Kolkata",
): AnalyticsReport {
  const totalBucket = aggregateBucket("all", "All", rows);
  const allLeads = rows.map((r) => computeLeadHours(r.createdAt, r.startAt));

  // Busiest slots matrix (Mon..Sun x 0..23 in viewer timezone)
  const slotCounts = new Map<string, number>();
  for (const r of rows) {
    if (r.status === "CANCELLED") continue;
    const isoDow = Number(formatInTimeZone(r.startAt, viewerTimezone, "i")); // 1=Mon..7=Sun
    const hour = Number(formatInTimeZone(r.startAt, viewerTimezone, "H")); // 0..23
    const dayIndex = Math.min(6, Math.max(0, isoDow - 1));
    const key = `${dayIndex}-${hour}`;
    slotCounts.set(key, (slotCounts.get(key) ?? 0) + 1);
  }

  const busiestSlots: BusiestSlotCell[] = [];
  for (let dayIndex = 0; dayIndex < 7; dayIndex++) {
    for (let hour = 8; hour <= 20; hour++) {
      busiestSlots.push({
        dayIndex,
        dayLabel: DAY_LABELS[dayIndex]!,
        hour,
        count: slotCounts.get(`${dayIndex}-${hour}`) ?? 0,
      });
    }
  }

  const topSlots = [...busiestSlots]
    .filter((c) => c.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 5)
    .map((c) => ({
      label: `${c.dayLabel} ${String(c.hour).padStart(2, "0")}:00`,
      count: c.count,
    }));

  return {
    summary: {
      booked: totalBucket.booked,
      held: totalBucket.held,
      noShow: totalBucket.noShow,
      cancelled: totalBucket.cancelled,
      upcoming: totalBucket.upcoming,
      converted: totalBucket.converted,
      showRatePct: totalBucket.showRatePct,
      conversionRatePct: totalBucket.conversionRatePct,
      avgLeadTimeHours: totalBucket.avgLeadTimeHours,
      medianLeadTimeHours: round1(computeMedian(allLeads)),
    },
    byClient: groupByDimension(rows, (r) => ({
      id: r.clientId ?? "direct",
      label: r.clientLabel,
    })),
    byCampaign: groupByDimension(rows, (r) => ({
      id: r.campaignId ?? "direct",
      label: r.campaignLabel,
    })),
    byRep: groupByDimension(rows, (r) => ({
      id: r.repId,
      label: r.repLabel,
    })),
    byAgent: groupByDimension(rows, (r) => ({
      id: r.agentId ?? "self-booked",
      label: r.agentLabel,
    })),
    busiestSlots,
    topSlots,
  };
}

/**
 * Neutralizes spreadsheet formula injection (=, +, -, @, tab, CR) and quotes RFC 4180 cells safely.
 */
export function escapeCsvCell(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? "" : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildAnalyticsCsv(report: AnalyticsReport): string {
  const header = [
    "Dimension",
    "Name",
    "Booked",
    "Held",
    "No-Show",
    "Cancelled",
    "Show Rate (%)",
    "Conversion Rate (%)",
    "Avg Lead Time (hrs)",
  ].join(",");

  const rows: string[] = [header];

  const appendRows = (dimension: string, buckets: AnalyticsMetricBucket[]) => {
    for (const b of buckets) {
      rows.push(
        [
          escapeCsvCell(dimension),
          escapeCsvCell(b.label),
          b.booked,
          b.held,
          b.noShow,
          b.cancelled,
          b.showRatePct,
          b.conversionRatePct,
          b.avgLeadTimeHours,
        ].join(","),
      );
    }
  };

  rows.push(
    [
      "Summary",
      "All Filtered Bookings",
      report.summary.booked,
      report.summary.held,
      report.summary.noShow,
      report.summary.cancelled,
      report.summary.showRatePct,
      report.summary.conversionRatePct,
      report.summary.avgLeadTimeHours,
    ].join(","),
  );
  appendRows("Client", report.byClient);
  appendRows("Campaign", report.byCampaign);
  appendRows("Rep", report.byRep);
  appendRows("Agent", report.byAgent);

  return rows.join("\r\n");
}
