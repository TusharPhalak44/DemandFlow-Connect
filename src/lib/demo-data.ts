import type { CampaignColorId } from "./tokens";

export interface TeamMember {
  id: string;
  name: string;
  role: "Admin" | "Campaign Manager" | "Sales Rep" | "Agent";
  title: string;
  email: string;
  timezone: string;
  avatarColor: CampaignColorId;
  calendarConnected: boolean;
  bookingsThisWeek: number;
}

export interface DemoClient {
  id: string;
  code: string; // 4-digit unique code e.g. 1010
  name: string;
  industry: string;
  status: "Active" | "Onboarding" | "Paused";
  activeCampaigns: number;
  bookingsThisMonth: number;
  showRate: number;
  leadOwner: string;
}

export interface DemoCampaign {
  id: string;
  clientCode: string;
  clientName: string;
  code: string; // e.g. 1010-02
  bookingSlug: string;
  name: string;
  type: "Appointment Generation" | "Demo Booking" | "Discovery Call" | "Custom";
  status: "Live" | "Draft" | "Paused" | "Ended";
  colorId: CampaignColorId;
  durationMin: number;
  bufferMin: number;
  timezone: string;
  assignmentMode: "Round Robin" | "Least Booked" | "Agent Picks";
  bookingsThisWeek: number;
  targetThisWeek: number;
  repIds: string[];
}

export interface DemoMeeting {
  id: string;
  title: string;
  prospectName: string;
  prospectCompany: string;
  prospectTitle: string;
  campaignCode: string;
  campaignName: string;
  colorId: CampaignColorId;
  hostId: string;
  startTimeLabel: string;
  durationMin: number;
  /** Offset in minutes relative to current view load (negative = already live) */
  startsInMin: number;
  status: "live" | "starting_soon" | "upcoming" | "completed";
  roomName: string;
  recording?: boolean;
  waitingCount?: number;
}

export interface DemoMoM {
  id: string;
  meetingTitle: string;
  prospectCompany: string;
  campaignCode: string;
  colorId: CampaignColorId;
  hostId: string;
  recordedAt: string;
  summary: string;
  decisionsCount: number;
  actionItemsCount: number;
  transcriptMoments: number;
  status: "Draft" | "Approved" | "Sent";
}

export interface DemoFollowUp {
  id: string;
  task: string;
  prospectName: string;
  company: string;
  campaignCode: string;
  colorId: CampaignColorId;
  ownerId: string;
  dueLabel: string;
  overdueDays: number;
  priority: "High" | "Medium";
  aiDraftReady: boolean;
}

export interface WeeklyCampaignDay {
  day: string;
  dateLabel: string;
  segments: {
    campaignCode: string;
    campaignName: string;
    colorId: CampaignColorId;
    count: number;
  }[];
}

export const TEAM_MEMBERS: TeamMember[] = [
  {
    id: "rep-arjun",
    name: "Arjun Mehta",
    role: "Sales Rep",
    title: "Principal Solutions Consultant",
    email: "arjun.mehta@tarajglobal.io",
    timezone: "Asia/Kolkata",
    avatarColor: 1,
    calendarConnected: true,
    bookingsThisWeek: 18,
  },
  {
    id: "rep-priya",
    name: "Priya Nair",
    role: "Sales Rep",
    title: "Senior Account Executive",
    email: "priya.nair@tarajglobal.io",
    timezone: "Asia/Kolkata",
    avatarColor: 2,
    calendarConnected: true,
    bookingsThisWeek: 15,
  },
  {
    id: "rep-daniel",
    name: "Daniel Brooks",
    role: "Sales Rep",
    title: "EMEA Enterprise AE",
    email: "daniel.brooks@tarajglobal.io",
    timezone: "Europe/London",
    avatarColor: 3,
    calendarConnected: true,
    bookingsThisWeek: 14,
  },
  {
    id: "rep-elena",
    name: "Elena Vance",
    role: "Sales Rep",
    title: "Strategic Partnerships Lead",
    email: "elena.vance@tarajglobal.io",
    timezone: "America/New_York",
    avatarColor: 6,
    calendarConnected: true,
    bookingsThisWeek: 17,
  },
  {
    id: "agent-rohan",
    name: "Rohan Verma",
    role: "Agent",
    title: "Senior SDR · Outbound Desk",
    email: "rohan.verma@tarajglobal.io",
    timezone: "Asia/Kolkata",
    avatarColor: 4,
    calendarConnected: true,
    bookingsThisWeek: 29,
  },
  {
    id: "admin-tushar",
    name: "Tushar Rao",
    role: "Admin",
    title: "Head of Revenue Operations",
    email: "tushar@tarajglobal.io",
    timezone: "Asia/Kolkata",
    avatarColor: 1,
    calendarConnected: true,
    bookingsThisWeek: 6,
  },
];

export const DEMO_CLIENTS: DemoClient[] = [
  {
    id: "cli-1010",
    code: "1010",
    name: "VantaScale Cloud",
    industry: "Enterprise Infrastructure",
    status: "Active",
    activeCampaigns: 3,
    bookingsThisMonth: 48,
    showRate: 88,
    leadOwner: "Arjun Mehta",
  },
  {
    id: "cli-1024",
    code: "1024",
    name: "Northstar Ledger",
    industry: "B2B FinTech",
    status: "Active",
    activeCampaigns: 2,
    bookingsThisMonth: 34,
    showRate: 84,
    leadOwner: "Priya Nair",
  },
  {
    id: "cli-1042",
    code: "1042",
    name: "Helios BioSystems",
    industry: "Clinical HealthTech",
    status: "Active",
    activeCampaigns: 2,
    bookingsThisMonth: 27,
    showRate: 81,
    leadOwner: "Daniel Brooks",
  },
  {
    id: "cli-1055",
    code: "1055",
    name: "Meridian Freight AI",
    industry: "Supply Chain Logistics",
    status: "Active",
    activeCampaigns: 1,
    bookingsThisMonth: 19,
    showRate: 79,
    leadOwner: "Elena Vance",
  },
  {
    id: "cli-1068",
    code: "1068",
    name: "Kestrel Cyber Defense",
    industry: "Security Operations",
    status: "Onboarding",
    activeCampaigns: 1,
    bookingsThisMonth: 11,
    showRate: 91,
    leadOwner: "Arjun Mehta",
  },
];

export const DEMO_CAMPAIGNS: DemoCampaign[] = [
  {
    id: "camp-1010-02",
    clientCode: "1010",
    clientName: "VantaScale Cloud",
    code: "1010-02",
    bookingSlug: "1010-02-x7k2p",
    name: "Enterprise Cloud Demo Q4",
    type: "Demo Booking",
    status: "Live",
    colorId: 1,
    durationMin: 30,
    bufferMin: 10,
    timezone: "Asia/Kolkata",
    assignmentMode: "Agent Picks",
    bookingsThisWeek: 22,
    targetThisWeek: 25,
    repIds: ["rep-arjun", "rep-priya", "rep-daniel", "rep-elena"],
  },
  {
    id: "camp-1024-01",
    clientCode: "1024",
    clientName: "Northstar Ledger",
    code: "1024-01",
    bookingSlug: "1024-01-m4q9r",
    name: "CFO Treasury Discovery",
    type: "Discovery Call",
    status: "Live",
    colorId: 3,
    durationMin: 45,
    bufferMin: 15,
    timezone: "Europe/London",
    assignmentMode: "Round Robin",
    bookingsThisWeek: 16,
    targetThisWeek: 20,
    repIds: ["rep-priya", "rep-daniel"],
  },
  {
    id: "camp-1042-01",
    clientCode: "1042",
    clientName: "Helios BioSystems",
    code: "1042-01",
    bookingSlug: "1042-01-v8n3w",
    name: "Clinical Data Pilot Outreach",
    type: "Appointment Generation",
    status: "Live",
    colorId: 5,
    durationMin: 30,
    bufferMin: 10,
    timezone: "America/New_York",
    assignmentMode: "Least Booked",
    bookingsThisWeek: 14,
    targetThisWeek: 15,
    repIds: ["rep-daniel", "rep-elena"],
  },
  {
    id: "camp-1055-01",
    clientCode: "1055",
    clientName: "Meridian Freight AI",
    code: "1055-01",
    bookingSlug: "1055-01-k2b6z",
    name: "EMEA Fleet Automation",
    type: "Demo Booking",
    status: "Live",
    colorId: 7,
    durationMin: 30,
    bufferMin: 5,
    timezone: "Europe/London",
    assignmentMode: "Round Robin",
    bookingsThisWeek: 12,
    targetThisWeek: 16,
    repIds: ["rep-arjun", "rep-elena"],
  },
  {
    id: "camp-1010-03",
    clientCode: "1010",
    clientName: "VantaScale Cloud",
    code: "1010-03",
    bookingSlug: "1010-03-t9p1x",
    name: "Security Architecture Review",
    type: "Custom",
    status: "Paused",
    colorId: 2,
    durationMin: 60,
    bufferMin: 15,
    timezone: "Asia/Kolkata",
    assignmentMode: "Agent Picks",
    bookingsThisWeek: 4,
    targetThisWeek: 8,
    repIds: ["rep-arjun", "rep-priya"],
  },
];

export const TODAY_MEETINGS: DemoMeeting[] = [
  {
    id: "mtg-1",
    title: "Architecture Walkthrough · VantaScale",
    prospectName: "Maya Lin",
    prospectCompany: "Kinetix Robotics",
    prospectTitle: "VP Engineering",
    campaignCode: "1010-02",
    campaignName: "Enterprise Cloud Demo Q4",
    colorId: 1,
    hostId: "rep-arjun",
    startTimeLabel: "19:55",
    durationMin: 30,
    startsInMin: -13,
    status: "live",
    roomName: "df-1010-kinetix",
    recording: true,
    waitingCount: 1,
  },
  {
    id: "mtg-2",
    title: "Treasury Automation Discovery",
    prospectName: "Henrik Lindholm",
    prospectCompany: "NordicPay Group",
    prospectTitle: "Chief Financial Officer",
    campaignCode: "1024-01",
    campaignName: "CFO Treasury Discovery",
    colorId: 3,
    hostId: "rep-priya",
    startTimeLabel: "20:20",
    durationMin: 45,
    startsInMin: 12,
    status: "starting_soon",
    roomName: "df-1024-nordicpay",
  },
  {
    id: "mtg-3",
    title: "Clinical Trial Data Ingestion Pilot",
    prospectName: "Dr. Claire Beaumont",
    prospectCompany: "Aurelia Labs",
    prospectTitle: "Director of Clinical Ops",
    campaignCode: "1042-01",
    campaignName: "Clinical Data Pilot Outreach",
    colorId: 5,
    hostId: "rep-daniel",
    startTimeLabel: "21:00",
    durationMin: 30,
    startsInMin: 52,
    status: "upcoming",
    roomName: "df-1042-aurelia",
  },
  {
    id: "mtg-4",
    title: "EMEA Route Optimization Demo",
    prospectName: "Lucas Meyer",
    prospectCompany: "RheinLogistik GmbH",
    prospectTitle: "Head of Fleet Ops",
    campaignCode: "1055-01",
    campaignName: "EMEA Fleet Automation",
    colorId: 7,
    hostId: "rep-elena",
    startTimeLabel: "21:45",
    durationMin: 30,
    startsInMin: 97,
    status: "upcoming",
    roomName: "df-1055-rhein",
  },
];

export const WEEKLY_BOOKINGS_BY_CAMPAIGN: WeeklyCampaignDay[] = [
  {
    day: "Mon",
    dateLabel: "Dec 1",
    segments: [
      { campaignCode: "1010-02", campaignName: "Enterprise Cloud Demo Q4", colorId: 1, count: 4 },
      { campaignCode: "1024-01", campaignName: "CFO Treasury Discovery", colorId: 3, count: 3 },
      { campaignCode: "1042-01", campaignName: "Clinical Data Pilot", colorId: 5, count: 2 },
      { campaignCode: "1055-01", campaignName: "EMEA Fleet Automation", colorId: 7, count: 2 },
    ],
  },
  {
    day: "Tue",
    dateLabel: "Dec 2",
    segments: [
      { campaignCode: "1010-02", campaignName: "Enterprise Cloud Demo Q4", colorId: 1, count: 5 },
      { campaignCode: "1024-01", campaignName: "CFO Treasury Discovery", colorId: 3, count: 4 },
      { campaignCode: "1042-01", campaignName: "Clinical Data Pilot", colorId: 5, count: 3 },
      { campaignCode: "1055-01", campaignName: "EMEA Fleet Automation", colorId: 7, count: 2 },
    ],
  },
  {
    day: "Wed",
    dateLabel: "Dec 3",
    segments: [
      { campaignCode: "1010-02", campaignName: "Enterprise Cloud Demo Q4", colorId: 1, count: 4 },
      { campaignCode: "1024-01", campaignName: "CFO Treasury Discovery", colorId: 3, count: 3 },
      { campaignCode: "1042-01", campaignName: "Clinical Data Pilot", colorId: 5, count: 4 },
      { campaignCode: "1055-01", campaignName: "EMEA Fleet Automation", colorId: 7, count: 3 },
    ],
  },
  {
    day: "Thu",
    dateLabel: "Dec 4",
    segments: [
      { campaignCode: "1010-02", campaignName: "Enterprise Cloud Demo Q4", colorId: 1, count: 6 },
      { campaignCode: "1024-01", campaignName: "CFO Treasury Discovery", colorId: 3, count: 3 },
      { campaignCode: "1042-01", campaignName: "Clinical Data Pilot", colorId: 5, count: 3 },
      { campaignCode: "1055-01", campaignName: "EMEA Fleet Automation", colorId: 7, count: 3 },
    ],
  },
  {
    day: "Fri",
    dateLabel: "Dec 5",
    segments: [
      { campaignCode: "1010-02", campaignName: "Enterprise Cloud Demo Q4", colorId: 1, count: 3 },
      { campaignCode: "1024-01", campaignName: "CFO Treasury Discovery", colorId: 3, count: 3 },
      { campaignCode: "1042-01", campaignName: "Clinical Data Pilot", colorId: 5, count: 2 },
      { campaignCode: "1055-01", campaignName: "EMEA Fleet Automation", colorId: 7, count: 2 },
    ],
  },
];

export const PENDING_MOMS: DemoMoM[] = [
  {
    id: "mom-1",
    meetingTitle: "SOC-2 & Multi-Region Deployment Review",
    prospectCompany: "Solstice Commerce",
    campaignCode: "1010-02",
    colorId: 1,
    hostId: "rep-arjun",
    recordedAt: "Today · 16:40",
    summary:
      "Prospect confirmed Q1 migration window for 140 seats. Needs VPC peering whitepaper and custom DPA redline before security sign-off.",
    decisionsCount: 3,
    actionItemsCount: 4,
    transcriptMoments: 4,
    status: "Draft",
  },
  {
    id: "mom-2",
    meetingTitle: "Automated Cash-Flow Reconciliation Demo",
    prospectCompany: "Veridian Capital",
    campaignCode: "1024-01",
    colorId: 3,
    hostId: "rep-priya",
    recordedAt: "Today · 14:15",
    summary:
      "CFO approved sandbox trial connected to NetSuite. Objection raised on ERP sync latency; resolved with webhook batching benchmark.",
    decisionsCount: 2,
    actionItemsCount: 3,
    transcriptMoments: 3,
    status: "Draft",
  },
  {
    id: "mom-3",
    meetingTitle: "Phase-II Telemetry Intake Scoping",
    prospectCompany: "Novagen Therapeutics",
    campaignCode: "1042-01",
    colorId: 5,
    hostId: "rep-daniel",
    recordedAt: "Yesterday · 18:05",
    summary:
      "Aligned on HIPAA BAA terms and 30-day pilot KPIs. Follow-up engineering workshop proposed for Thursday morning GMT.",
    decisionsCount: 2,
    actionItemsCount: 2,
    transcriptMoments: 2,
    status: "Draft",
  },
];

export const OVERDUE_FOLLOWUPS: DemoFollowUp[] = [
  {
    id: "fu-1",
    task: "Send VPC peering architecture brief & pricing matrix",
    prospectName: "Devon Park",
    company: "Solstice Commerce",
    campaignCode: "1010-02",
    colorId: 1,
    ownerId: "rep-arjun",
    dueLabel: "2d overdue",
    overdueDays: 2,
    priority: "High",
    aiDraftReady: true,
  },
  {
    id: "fu-2",
    task: "Share NetSuite sandbox credentials + security questionnaire",
    prospectName: "Ananya Kapoor",
    company: "Veridian Capital",
    campaignCode: "1024-01",
    colorId: 3,
    ownerId: "rep-priya",
    dueLabel: "1d overdue",
    overdueDays: 1,
    priority: "High",
    aiDraftReady: true,
  },
  {
    id: "fu-3",
    task: "Book technical validation call with clinical IT lead",
    prospectName: "Marcus Sterling",
    company: "Novagen Therapeutics",
    campaignCode: "1042-01",
    colorId: 5,
    ownerId: "rep-daniel",
    dueLabel: "5h overdue",
    overdueDays: 0,
    priority: "Medium",
    aiDraftReady: false,
  },
  {
    id: "fu-4",
    task: "Confirm EMEA customs API rate limits for Q1 rollout",
    prospectName: "Sofie Lindqvist",
    company: "Baltic Cargo AB",
    campaignCode: "1055-01",
    colorId: 7,
    ownerId: "rep-elena",
    dueLabel: "3d overdue",
    overdueDays: 3,
    priority: "High",
    aiDraftReady: true,
  },
];

export interface AgentSlotDay {
  dateIso: string;
  weekday: string;
  dayNum: string;
  monthShort: string;
  density: number; // 0 to 1
  openSlotsCount: number;
  slots: {
    id: string;
    timeLabel: string; // e.g. "09:30"
    endLabel: string;  // e.g. "10:00"
    period: "Morning" | "Afternoon" | "Evening";
    repIds: string[];
  }[];
}

export const AGENT_BOOKING_DAYS: AgentSlotDay[] = [
  {
    dateIso: "2026-12-08",
    weekday: "Tue",
    dayNum: "08",
    monthShort: "Dec",
    density: 0.85,
    openSlotsCount: 10,
    slots: [
      { id: "d1-0930", timeLabel: "09:30", endLabel: "10:00", period: "Morning", repIds: ["rep-arjun", "rep-priya"] },
      { id: "d1-1015", timeLabel: "10:15", endLabel: "10:45", period: "Morning", repIds: ["rep-arjun", "rep-priya", "rep-daniel"] },
      { id: "d1-1100", timeLabel: "11:00", endLabel: "11:30", period: "Morning", repIds: ["rep-priya", "rep-elena"] },
      { id: "d1-1145", timeLabel: "11:45", endLabel: "12:15", period: "Morning", repIds: ["rep-arjun"] },
      { id: "d1-1330", timeLabel: "13:30", endLabel: "14:00", period: "Afternoon", repIds: ["rep-daniel", "rep-elena"] },
      { id: "d1-1415", timeLabel: "14:15", endLabel: "14:45", period: "Afternoon", repIds: ["rep-arjun", "rep-daniel"] },
      { id: "d1-1500", timeLabel: "15:00", endLabel: "15:30", period: "Afternoon", repIds: ["rep-priya", "rep-daniel", "rep-elena"] },
      { id: "d1-1545", timeLabel: "15:45", endLabel: "16:15", period: "Afternoon", repIds: ["rep-arjun", "rep-elena"] },
      { id: "d1-1700", timeLabel: "17:00", endLabel: "17:30", period: "Evening", repIds: ["rep-daniel"] },
      { id: "d1-1745", timeLabel: "17:45", endLabel: "18:15", period: "Evening", repIds: ["rep-elena", "rep-priya"] },
    ],
  },
  {
    dateIso: "2026-12-09",
    weekday: "Wed",
    dayNum: "09",
    monthShort: "Dec",
    density: 0.65,
    openSlotsCount: 7,
    slots: [
      { id: "d2-0930", timeLabel: "09:30", endLabel: "10:00", period: "Morning", repIds: ["rep-priya"] },
      { id: "d2-1015", timeLabel: "10:15", endLabel: "10:45", period: "Morning", repIds: ["rep-arjun", "rep-daniel"] },
      { id: "d2-1130", timeLabel: "11:30", endLabel: "12:00", period: "Morning", repIds: ["rep-arjun", "rep-priya", "rep-elena"] },
      { id: "d2-1400", timeLabel: "14:00", endLabel: "14:30", period: "Afternoon", repIds: ["rep-daniel", "rep-elena"] },
      { id: "d2-1515", timeLabel: "15:15", endLabel: "15:45", period: "Afternoon", repIds: ["rep-arjun"] },
      { id: "d2-1630", timeLabel: "16:30", endLabel: "17:00", period: "Afternoon", repIds: ["rep-priya", "rep-daniel"] },
      { id: "d2-1730", timeLabel: "17:30", endLabel: "18:00", period: "Evening", repIds: ["rep-elena"] },
    ],
  },
  {
    dateIso: "2026-12-10",
    weekday: "Thu",
    dayNum: "10",
    monthShort: "Dec",
    density: 0.92,
    openSlotsCount: 11,
    slots: [
      { id: "d3-0900", timeLabel: "09:00", endLabel: "09:30", period: "Morning", repIds: ["rep-arjun", "rep-priya"] },
      { id: "d3-0945", timeLabel: "09:45", endLabel: "10:15", period: "Morning", repIds: ["rep-arjun", "rep-daniel", "rep-elena"] },
      { id: "d3-1030", timeLabel: "10:30", endLabel: "11:00", period: "Morning", repIds: ["rep-priya", "rep-daniel"] },
      { id: "d3-1115", timeLabel: "11:15", endLabel: "11:45", period: "Morning", repIds: ["rep-arjun", "rep-elena"] },
      { id: "d3-1315", timeLabel: "13:15", endLabel: "13:45", period: "Afternoon", repIds: ["rep-priya"] },
      { id: "d3-1400", timeLabel: "14:00", endLabel: "14:30", period: "Afternoon", repIds: ["rep-arjun", "rep-priya", "rep-daniel"] },
      { id: "d3-1445", timeLabel: "14:45", endLabel: "15:15", period: "Afternoon", repIds: ["rep-daniel", "rep-elena"] },
      { id: "d3-1530", timeLabel: "15:30", endLabel: "16:00", period: "Afternoon", repIds: ["rep-arjun"] },
      { id: "d3-1615", timeLabel: "16:15", endLabel: "16:45", period: "Afternoon", repIds: ["rep-priya", "rep-elena"] },
      { id: "d3-1715", timeLabel: "17:15", endLabel: "17:45", period: "Evening", repIds: ["rep-daniel"] },
      { id: "d3-1800", timeLabel: "18:00", endLabel: "18:30", period: "Evening", repIds: ["rep-elena"] },
    ],
  },
  {
    dateIso: "2026-12-11",
    weekday: "Fri",
    dayNum: "11",
    monthShort: "Dec",
    density: 0.48,
    openSlotsCount: 5,
    slots: [
      { id: "d4-1000", timeLabel: "10:00", endLabel: "10:30", period: "Morning", repIds: ["rep-arjun", "rep-priya"] },
      { id: "d4-1100", timeLabel: "11:00", endLabel: "11:30", period: "Morning", repIds: ["rep-daniel"] },
      { id: "d4-1330", timeLabel: "13:30", endLabel: "14:00", period: "Afternoon", repIds: ["rep-priya", "rep-elena"] },
      { id: "d4-1500", timeLabel: "15:00", endLabel: "15:30", period: "Afternoon", repIds: ["rep-arjun"] },
      { id: "d4-1630", timeLabel: "16:30", endLabel: "17:00", period: "Afternoon", repIds: ["rep-daniel", "rep-elena"] },
    ],
  },
  {
    dateIso: "2026-12-14",
    weekday: "Mon",
    dayNum: "14",
    monthShort: "Dec",
    density: 0.78,
    openSlotsCount: 8,
    slots: [
      { id: "d5-0930", timeLabel: "09:30", endLabel: "10:00", period: "Morning", repIds: ["rep-arjun", "rep-priya", "rep-daniel"] },
      { id: "d5-1030", timeLabel: "10:30", endLabel: "11:00", period: "Morning", repIds: ["rep-priya", "rep-elena"] },
      { id: "d5-1130", timeLabel: "11:30", endLabel: "12:00", period: "Morning", repIds: ["rep-arjun"] },
      { id: "d5-1400", timeLabel: "14:00", endLabel: "14:30", period: "Afternoon", repIds: ["rep-daniel", "rep-elena"] },
      { id: "d5-1445", timeLabel: "14:45", endLabel: "15:15", period: "Afternoon", repIds: ["rep-arjun", "rep-priya"] },
      { id: "d5-1545", timeLabel: "15:45", endLabel: "16:15", period: "Afternoon", repIds: ["rep-daniel"] },
      { id: "d5-1645", timeLabel: "16:45", endLabel: "17:15", period: "Afternoon", repIds: ["rep-elena"] },
      { id: "d5-1730", timeLabel: "17:30", endLabel: "18:00", period: "Evening", repIds: ["rep-arjun", "rep-elena"] },
    ],
  },
  {
    dateIso: "2026-12-15",
    weekday: "Tue",
    dayNum: "15",
    monthShort: "Dec",
    density: 0.35,
    openSlotsCount: 4,
    slots: [
      { id: "d6-1000", timeLabel: "10:00", endLabel: "10:30", period: "Morning", repIds: ["rep-arjun"] },
      { id: "d6-1115", timeLabel: "11:15", endLabel: "11:45", period: "Morning", repIds: ["rep-priya", "rep-daniel"] },
      { id: "d6-1430", timeLabel: "14:30", endLabel: "15:00", period: "Afternoon", repIds: ["rep-elena"] },
      { id: "d6-1600", timeLabel: "16:00", endLabel: "16:30", period: "Afternoon", repIds: ["rep-arjun", "rep-priya"] },
    ],
  },
  {
    dateIso: "2026-12-16",
    weekday: "Wed",
    dayNum: "16",
    monthShort: "Dec",
    density: 0.72,
    openSlotsCount: 6,
    slots: [
      { id: "d7-0930", timeLabel: "09:30", endLabel: "10:00", period: "Morning", repIds: ["rep-priya", "rep-daniel"] },
      { id: "d7-1030", timeLabel: "10:30", endLabel: "11:00", period: "Morning", repIds: ["rep-arjun", "rep-elena"] },
      { id: "d7-1345", timeLabel: "13:45", endLabel: "14:15", period: "Afternoon", repIds: ["rep-arjun", "rep-priya"] },
      { id: "d7-1500", timeLabel: "15:00", endLabel: "15:30", period: "Afternoon", repIds: ["rep-daniel", "rep-elena"] },
      { id: "d7-1615", timeLabel: "16:15", endLabel: "16:45", period: "Afternoon", repIds: ["rep-priya"] },
      { id: "d7-1730", timeLabel: "17:30", endLabel: "18:00", period: "Evening", repIds: ["rep-arjun"] },
    ],
  },
];

export const COMMON_TIMEZONES = [
  { value: "Asia/Kolkata", label: "Asia/Kolkata (IST · UTC+5:30)" },
  { value: "Europe/London", label: "Europe/London (GMT · UTC+0:00)" },
  { value: "Europe/Berlin", label: "Europe/Berlin (CET · UTC+1:00)" },
  { value: "America/New_York", label: "America/New_York (EST · UTC-5:00)" },
  { value: "America/Chicago", label: "America/Chicago (CST · UTC-6:00)" },
  { value: "America/Los_Angeles", label: "America/Los_Angeles (PST · UTC-8:00)" },
  { value: "Asia/Singapore", label: "Asia/Singapore (SGT · UTC+8:00)" },
  { value: "Asia/Dubai", label: "Asia/Dubai (GST · UTC+4:00)" },
  { value: "Australia/Sydney", label: "Australia/Sydney (AEDT · UTC+11:00)" },
];

export function getMemberById(id: string): TeamMember {
  return TEAM_MEMBERS.find((m) => m.id === id) ?? TEAM_MEMBERS[0]!;
}
