import fs from "node:fs";
import path from "node:path";
import {
  AssignmentMode,
  BookingStatus,
  CampaignMemberRole,
  CampaignStatus,
  CampaignType,
  ClientStatus,
  DealStage,
  IntakeFieldType,
  MeetingLocationType,
  NotificationType,
  PrismaClient,
  Role,
  UserStatus,
} from "@prisma/client";

if (!process.env.DATABASE_URL) {
  const envLocalPath = path.resolve(process.cwd(), ".env.local");
  if (fs.existsSync(envLocalPath) && typeof process.loadEnvFile === "function") {
    process.loadEnvFile(envLocalPath);
  }
}

const prisma = new PrismaClient();

const DEFAULT_WORKING_HOURS = {
  mon: { enabled: true, start: "09:00", end: "18:30" },
  tue: { enabled: true, start: "09:00", end: "18:30" },
  wed: { enabled: true, start: "09:00", end: "18:30" },
  thu: { enabled: true, start: "09:00", end: "18:30" },
  fri: { enabled: true, start: "09:00", end: "17:30" },
  sat: { enabled: false, start: "09:00", end: "13:00" },
  sun: { enabled: false, start: "09:00", end: "13:00" },
};

async function main() {
  console.log("Seeding DemandFlow Connect (Phase 1 Foundations)...");

  // 1. Organization
  const org = await prisma.organization.upsert({
    where: { slug: "taraj-global" },
    update: {
      name: "TaRaj Global",
      defaultTimezone: "Asia/Kolkata",
      branding: {
        productName: "DemandFlow Connect",
        tagline: "One Platform. Every Meeting. Every Opportunity.",
        accentToken: "--accent",
      },
    },
    create: {
      name: "TaRaj Global",
      slug: "taraj-global",
      defaultTimezone: "Asia/Kolkata",
      branding: {
        productName: "DemandFlow Connect",
        tagline: "One Platform. Every Meeting. Every Opportunity.",
        accentToken: "--accent",
      },
    },
  });

  // 2. Users — one per role (plus second REP)
  const seedUsers = [
    {
      email: "tushar@tarajglobal.io",
      username: "tushar-rao",
      name: "Tushar Rao",
      title: "Head of Revenue Operations",
      publicBio: "Helping B2B revenue teams scale outbound meeting pipelines across EMEA, US, and APAC.",
      role: Role.ADMIN,
      timezone: "Asia/Kolkata",
      avatarColor: 1,
    },
    {
      email: "falaktushar8@gmail.com",
      username: "tushar-phalak",
      name: "Tushar Phalak",
      title: "Founder & Workspace Admin",
      publicBio: "Founder at TaRaj Global. Book a focused walkthrough of DemandFlow Connect or partnership strategy.",
      role: Role.ADMIN,
      timezone: "Asia/Kolkata",
      avatarColor: 5,
    },
    {
      email: "kavya@tarajglobal.io",
      username: "kavya-deshmukh",
      name: "Kavya Deshmukh",
      title: "Senior Account Manager",
      publicBio: "Campaign strategy, client onboarding, and quarterly review desk.",
      role: Role.CAMPAIGN_MANAGER,
      timezone: "Asia/Kolkata",
      avatarColor: 6,
    },
    {
      email: "arjun.mehta@tarajglobal.io",
      username: "arjun-mehta",
      name: "Arjun Mehta",
      title: "Principal Solutions Consultant",
      publicBio: "Enterprise cloud discovery, technical architecture reviews, and live product walkthroughs.",
      role: Role.REP,
      timezone: "Asia/Kolkata",
      avatarColor: 1,
    },
    {
      email: "priya.nair@tarajglobal.io",
      username: "priya-nair",
      name: "Priya Nair",
      title: "Senior Account Executive",
      publicBio: "FinTech and enterprise SaaS discovery calls for Series B+ leadership teams.",
      role: Role.REP,
      timezone: "Asia/Kolkata",
      avatarColor: 2,
    },
    {
      email: "rohan.verma@tarajglobal.io",
      username: null,
      name: "Rohan Verma",
      title: "Senior SDR · Outbound Desk",
      publicBio: null,
      role: Role.AGENT,
      timezone: "Asia/Kolkata",
      avatarColor: 4,
    },
    {
      email: "viewer@vantascale.io",
      username: null,
      name: "Maya Lin",
      title: "VP Engineering · VantaScale Client Viewer",
      publicBio: null,
      role: Role.CLIENT_VIEWER,
      timezone: "America/Los_Angeles",
      avatarColor: 3,
    },
  ];

  const usersByEmail = new Map<string, { id: string; email: string }>();

  for (const u of seedUsers) {
    const user = await prisma.user.upsert({
      where: { email: u.email },
      update: {
        orgId: org.id,
        username: u.username,
        name: u.name,
        title: u.title,
        publicBio: u.publicBio,
        role: u.role,
        status: UserStatus.ACTIVE,
        timezone: u.timezone,
        avatarColor: u.avatarColor,
      },
      create: {
        orgId: org.id,
        email: u.email,
        username: u.username,
        name: u.name,
        title: u.title,
        publicBio: u.publicBio,
        role: u.role,
        status: UserStatus.ACTIVE,
        timezone: u.timezone,
        avatarColor: u.avatarColor,
        emailVerified: new Date(),
      },
    });
    usersByEmail.set(u.email, { id: user.id, email: user.email });
  }

  const adminId = usersByEmail.get("tushar@tarajglobal.io")!.id;
  const ownerGmailId = usersByEmail.get("falaktushar8@gmail.com")!.id;
  const managerId = usersByEmail.get("kavya@tarajglobal.io")!.id;
  const arjunId = usersByEmail.get("arjun.mehta@tarajglobal.io")!.id;
  const priyaId = usersByEmail.get("priya.nair@tarajglobal.io")!.id;
  const rohanId = usersByEmail.get("rohan.verma@tarajglobal.io")!.id;

  // 3. Clients (unique 4-digit codes per org; explicit managerId for Campaign Manager RBAC)
  const seedClients = [
    {
      code: "1010",
      name: "VantaScale Cloud",
      industry: "Enterprise Infrastructure",
      status: ClientStatus.ACTIVE,
      leadOwnerId: arjunId,
      managerId,
      notes: "Flagship enterprise infrastructure client. Q4 cloud rollout.",
    },
    {
      code: "1024",
      name: "Northstar Ledger",
      industry: "B2B FinTech",
      status: ClientStatus.ACTIVE,
      leadOwnerId: priyaId,
      managerId,
      notes: "Treasury automation outreach targeting Series B+ CFOs.",
    },
    {
      code: "1042",
      name: "Helios BioSystems",
      industry: "Clinical HealthTech",
      status: ClientStatus.ACTIVE,
      leadOwnerId: arjunId,
      managerId: null,
      notes: "HIPAA-compliant clinical trial ingestion pilots.",
    },
    {
      code: "1055",
      name: "Meridian Freight AI",
      industry: "Supply Chain Logistics",
      status: ClientStatus.ACTIVE,
      leadOwnerId: priyaId,
      managerId: null,
      notes: "EMEA fleet route automation campaign.",
    },
    {
      code: "1068",
      name: "Kestrel Cyber Defense",
      industry: "Security Operations",
      status: ClientStatus.ONBOARDING,
      leadOwnerId: arjunId,
      managerId: null,
      notes: "Onboarding for Q1 SOC leadership demos.",
    },
  ];

  const clientsByCode = new Map<string, { id: string }>();

  for (const c of seedClients) {
    const client = await prisma.client.upsert({
      where: { orgId_code: { orgId: org.id, code: c.code } },
      update: {
        name: c.name,
        industry: c.industry,
        status: c.status,
        leadOwnerId: c.leadOwnerId,
        managerId: c.managerId,
        notes: c.notes,
        archivedAt: null,
      },
      create: {
        orgId: org.id,
        ...c,
      },
    });
    clientsByCode.set(c.code, { id: client.id });
  }

  // 4. Campaigns + Rules + Members + Default Intake Fields
  const seedCampaigns = [
    {
      clientCode: "1010",
      code: "1010-02",
      name: "Enterprise Cloud Demo Q4",
      type: CampaignType.DEMO_BOOKING,
      status: CampaignStatus.LIVE,
      bookingSlug: "1010-02-x7k2p",
      colorId: 1,
      durationMin: 30,
      bufferMin: 10,
      timezone: "Asia/Kolkata",
      assignmentMode: AssignmentMode.AGENT_PICKS,
    },
    {
      clientCode: "1024",
      code: "1024-01",
      name: "CFO Treasury Discovery",
      type: CampaignType.DISCOVERY,
      status: CampaignStatus.LIVE,
      bookingSlug: "1024-01-m4q9r",
      colorId: 3,
      durationMin: 45,
      bufferMin: 15,
      timezone: "Europe/London",
      assignmentMode: AssignmentMode.ROUND_ROBIN,
    },
    {
      clientCode: "1042",
      code: "1042-01",
      name: "Clinical Data Pilot Outreach",
      type: CampaignType.APPOINTMENT_GENERATION,
      status: CampaignStatus.LIVE,
      bookingSlug: "1042-01-v8n3w",
      colorId: 5,
      durationMin: 30,
      bufferMin: 10,
      timezone: "America/New_York",
      assignmentMode: AssignmentMode.LEAST_BOOKED,
    },
    {
      clientCode: "1055",
      code: "1055-01",
      name: "EMEA Fleet Automation",
      type: CampaignType.DEMO_BOOKING,
      status: CampaignStatus.LIVE,
      bookingSlug: "1055-01-k2b6z",
      colorId: 7,
      durationMin: 30,
      bufferMin: 5,
      timezone: "Europe/London",
      assignmentMode: AssignmentMode.ROUND_ROBIN,
    },
  ];

  const campaignsByCode = new Map<string, { id: string; clientId: string }>();

  for (const camp of seedCampaigns) {
    const clientId = clientsByCode.get(camp.clientCode)!.id;
    const campaign = await prisma.campaign.upsert({
      where: { orgId_code: { orgId: org.id, code: camp.code } },
      update: {
        name: camp.name,
        type: camp.type,
        status: camp.status,
        colorId: camp.colorId,
        archivedAt: null,
      },
      create: {
        orgId: org.id,
        clientId,
        code: camp.code,
        name: camp.name,
        type: camp.type,
        status: camp.status,
        startDate: new Date("2026-12-01T00:00:00Z"),
        bookingSlug: camp.bookingSlug,
        colorId: camp.colorId,
      },
    });
    campaignsByCode.set(camp.code, { id: campaign.id, clientId });

    await prisma.campaignRules.upsert({
      where: { campaignId: campaign.id },
      update: {
        durationMin: camp.durationMin,
        bufferBefore: camp.bufferMin,
        bufferAfter: camp.bufferMin,
        timezone: camp.timezone,
        assignmentMode: camp.assignmentMode,
      },
      create: {
        orgId: org.id,
        campaignId: campaign.id,
        durationMin: camp.durationMin,
        bufferBefore: camp.bufferMin,
        bufferAfter: camp.bufferMin,
        minNoticeMin: 240,
        maxDaysAhead: 14,
        dailyCapPerRep: 8,
        workingHours: DEFAULT_WORKING_HOURS,
        timezone: camp.timezone,
        blackoutDates: [],
        assignmentMode: camp.assignmentMode,
      },
    });

    // Assign Reps + Agent (Rohan is assigned to 1010-02 and 1024-01 so Agent RBAC scoping is visible)
    const memberships = [
      { userId: arjunId, memberRole: CampaignMemberRole.REP },
      { userId: priyaId, memberRole: CampaignMemberRole.REP },
      ...(camp.code === "1010-02"
        ? [{ userId: ownerGmailId, memberRole: CampaignMemberRole.REP }]
        : []),
      ...(camp.code === "1010-02" || camp.code === "1024-01"
        ? [{ userId: rohanId, memberRole: CampaignMemberRole.AGENT }]
        : []),
    ];
    for (const m of memberships) {
      await prisma.campaignMember.upsert({
        where: {
          campaignId_userId_memberRole: {
            campaignId: campaign.id,
            userId: m.userId,
            memberRole: m.memberRole,
          },
        },
        update: {},
        create: {
          orgId: org.id,
          campaignId: campaign.id,
          userId: m.userId,
          memberRole: m.memberRole,
        },
      });
    }
    if (camp.code !== "1010-02" && camp.code !== "1024-01") {
      await prisma.campaignMember.deleteMany({
        where: {
          orgId: org.id,
          campaignId: campaign.id,
          userId: rohanId,
          memberRole: CampaignMemberRole.AGENT,
        },
      });
    }

    // Seed default intake fields if none exist for this campaign
    const existingFields = await prisma.intakeField.count({
      where: { orgId: org.id, campaignId: campaign.id },
    });
    if (existingFields === 0) {
      await prisma.intakeField.createMany({
        data: [
          { orgId: org.id, campaignId: campaign.id, label: "Prospect Name", type: IntakeFieldType.TEXT, required: true, order: 1 },
          { orgId: org.id, campaignId: campaign.id, label: "Company", type: IntakeFieldType.TEXT, required: true, order: 2 },
          { orgId: org.id, campaignId: campaign.id, label: "Work Email", type: IntakeFieldType.EMAIL, required: true, order: 3 },
          { orgId: org.id, campaignId: campaign.id, label: "Phone", type: IntakeFieldType.PHONE, required: false, order: 4 },
          { orgId: org.id, campaignId: campaign.id, label: "Qualification Notes", type: IntakeFieldType.TEXTAREA, required: false, order: 5 },
        ],
      });
    }
  }

  // 4b. Seed realistic contacts & bookings across campaigns for Agent Dashboard & Master Calendar
  const nowUtc = new Date();
  const baseDay = new Date(
    Date.UTC(nowUtc.getUTCFullYear(), nowUtc.getUTCMonth(), nowUtc.getUTCDate(), 0, 0, 0),
  );
  const utcAt = (dayOffset: number, hour: number, minute = 0) =>
    new Date(baseDay.getTime() + dayOffset * 86400_000 + hour * 3600_000 + minute * 60_000);

  const seedBookings = [
    {
      manageToken: "seed-dfc-b1",
      campaignCode: "1010-02",
      hostUserId: arjunId,
      bookedByUserId: rohanId,
      contactName: "Vikram Malhotra",
      contactEmail: "vikram@kinetixcloud.io",
      company: "Kinetix Cloud",
      title: "VP Infrastructure",
      prospectTimezone: "Asia/Kolkata",
      startAt: utcAt(0, 6, 30), // 12:00 IST today
      endAt: utcAt(0, 7, 0),
      status: BookingStatus.CONFIRMED,
    },
    {
      manageToken: "seed-dfc-b2",
      campaignCode: "1024-01",
      hostUserId: priyaId,
      bookedByUserId: rohanId,
      contactName: "Hannah Lindqvist",
      contactEmail: "hannah@nordicpay.eu",
      company: "NordicPay",
      title: "Chief Financial Officer",
      prospectTimezone: "Europe/London",
      startAt: utcAt(0, 10, 0), // 15:30 IST / 10:00 GMT today
      endAt: utcAt(0, 10, 45),
      status: BookingStatus.CONFIRMED,
    },
    {
      manageToken: "seed-dfc-b3",
      campaignCode: "1042-01",
      hostUserId: arjunId,
      bookedByUserId: adminId,
      contactName: "Dr. Elena Vasquez",
      contactEmail: "elena@aureliabio.com",
      company: "Aurelia Bio",
      title: "Head of Clinical Ops",
      prospectTimezone: "America/New_York",
      startAt: utcAt(1, 14, 0), // Tomorrow
      endAt: utcAt(1, 14, 30),
      status: BookingStatus.CONFIRMED,
    },
    {
      manageToken: "seed-dfc-b4",
      campaignCode: "1055-01",
      hostUserId: priyaId,
      bookedByUserId: adminId,
      contactName: "Lukas Weber",
      contactEmail: "lukas@rheinlogistik.de",
      company: "RheinLogistik",
      title: "Director of Fleet Ops",
      prospectTimezone: "Europe/London",
      startAt: utcAt(2, 9, 30),
      endAt: utcAt(2, 10, 0),
      status: BookingStatus.CONFIRMED,
    },
    {
      manageToken: "seed-dfc-b5",
      campaignCode: "1010-02",
      hostUserId: priyaId,
      bookedByUserId: rohanId,
      contactName: "Nikhil Joshi",
      contactEmail: "nikhil@stratosdata.io",
      company: "Stratos Data",
      title: "CTO",
      prospectTimezone: "Asia/Kolkata",
      startAt: utcAt(-1, 8, 0), // Yesterday — completed
      endAt: utcAt(-1, 8, 30),
      status: BookingStatus.COMPLETED,
    },
  ];

  for (const sb of seedBookings) {
    const campInfo = campaignsByCode.get(sb.campaignCode);
    if (!campInfo) continue;

    let contact = await prisma.contact.findFirst({
      where: { orgId: org.id, clientId: campInfo.clientId, email: sb.contactEmail },
    });
    if (!contact) {
      contact = await prisma.contact.create({
        data: {
          orgId: org.id,
          clientId: campInfo.clientId,
          name: sb.contactName,
          email: sb.contactEmail,
          title: `${sb.title} · ${sb.company}`,
        },
      });
    }

    const existingBooking = await prisma.booking.findUnique({
      where: { manageToken: sb.manageToken },
    });
    if (!existingBooking) {
      // Check no overlapping confirmed booking for this host before creating
      const overlap = await prisma.booking.findFirst({
        where: {
          orgId: org.id,
          hostUserId: sb.hostUserId,
          status: BookingStatus.CONFIRMED,
          startAt: { lt: sb.endAt },
          endAt: { gt: sb.startAt },
        },
      });
      if (!overlap) {
        await prisma.booking.create({
          data: {
            orgId: org.id,
            campaignId: campInfo.id,
            hostUserId: sb.hostUserId,
            bookedByUserId: sb.bookedByUserId,
            contactId: contact.id,
            startAt: sb.startAt,
            endAt: sb.endAt,
            status: sb.status,
            prospectTimezone: sb.prospectTimezone,
            intakeAnswers: {
              "Prospect Name": sb.contactName,
              Company: sb.company,
              "Work Email": sb.contactEmail,
            },
            manageToken: sb.manageToken,
          },
        });
      }
    }
  }

  // 4c. Seed per-rep Meeting Types for External Public Booking (/meet/[username]/[slug])
  const seedMeetingTypes = [
    {
      userId: arjunId,
      name: "30-Min Discovery Call",
      slug: "discovery-30",
      description:
        "A focused 30-minute conversation to map your current workflow, target pipeline goals, and next steps.",
      durationMin: 30,
      locationType: MeetingLocationType.GOOGLE_MEET,
      locationDetails: "Google Meet link generated upon confirmation",
      bufferBefore: 10,
      bufferAfter: 10,
      minNoticeMin: 120,
      maxDaysAhead: 21,
      dailyCap: 6,
      colorId: 1,
      intakeQuestions: [
        {
          id: "q-team-size",
          label: "Current sales team size",
          type: "SELECT",
          required: true,
          options: ["1–10 reps", "11–50 reps", "51–200 reps", "200+ reps"],
        },
        {
          id: "q-goal",
          label: "What would you like to cover on this call?",
          type: "TEXTAREA",
          required: false,
        },
      ],
    },
    {
      userId: arjunId,
      name: "45-Min Architecture Deep Dive",
      slug: "architecture-deep-dive-45",
      description:
        "Technical walkthrough covering security, multi-tenant calendar sync, CRM webhooks, and deployment topology.",
      durationMin: 45,
      locationType: MeetingLocationType.GOOGLE_MEET,
      locationDetails: "Google Meet video room",
      bufferBefore: 15,
      bufferAfter: 15,
      minNoticeMin: 240,
      maxDaysAhead: 21,
      dailyCap: 4,
      colorId: 3,
      intakeQuestions: [
        {
          id: "q-stack",
          label: "Current CRM / Calendar stack",
          type: "TEXT",
          required: true,
        },
      ],
    },
    {
      userId: priyaId,
      name: "20-Min Executive Intro",
      slug: "intro-call-20",
      description:
        "Quick introductory call to explore fit for outbound campaign management and executive demo booking.",
      durationMin: 20,
      locationType: MeetingLocationType.PHONE,
      locationDetails: "Direct phone bridge (dial-in sent by email)",
      bufferBefore: 5,
      bufferAfter: 10,
      minNoticeMin: 60,
      maxDaysAhead: 14,
      dailyCap: 8,
      colorId: 2,
      intakeQuestions: [
        {
          id: "q-phone",
          label: "Best phone number to reach you",
          type: "PHONE",
          required: true,
        },
      ],
    },
    {
      userId: ownerGmailId,
      name: "30-Min Founder Briefing",
      slug: "founder-briefing-30",
      description:
        "Direct session with TaRaj Global leadership on enterprise rollout and strategic partnerships.",
      durationMin: 30,
      locationType: MeetingLocationType.GOOGLE_MEET,
      locationDetails: "Google Meet video room",
      bufferBefore: 10,
      bufferAfter: 10,
      minNoticeMin: 120,
      maxDaysAhead: 21,
      dailyCap: 5,
      colorId: 5,
      intakeQuestions: [],
    },
  ];

  for (const mt of seedMeetingTypes) {
    await prisma.meetingType.upsert({
      where: { userId_slug: { userId: mt.userId, slug: mt.slug } },
      update: {
        name: mt.name,
        description: mt.description,
        durationMin: mt.durationMin,
        locationType: mt.locationType,
        locationDetails: mt.locationDetails,
        bufferBefore: mt.bufferBefore,
        bufferAfter: mt.bufferAfter,
        minNoticeMin: mt.minNoticeMin,
        maxDaysAhead: mt.maxDaysAhead,
        dailyCap: mt.dailyCap,
        colorId: mt.colorId,
        workingHours: DEFAULT_WORKING_HOURS,
        intakeQuestions: mt.intakeQuestions,
        active: true,
      },
      create: {
        orgId: org.id,
        userId: mt.userId,
        name: mt.name,
        slug: mt.slug,
        description: mt.description,
        durationMin: mt.durationMin,
        locationType: mt.locationType,
        locationDetails: mt.locationDetails,
        bufferBefore: mt.bufferBefore,
        bufferAfter: mt.bufferAfter,
        minNoticeMin: mt.minNoticeMin,
        maxDaysAhead: mt.maxDaysAhead,
        dailyCap: mt.dailyCap,
        colorId: mt.colorId,
        workingHours: DEFAULT_WORKING_HOURS,
        intakeQuestions: mt.intakeQuestions,
        active: true,
      },
    });
  }

  // 5. Phase 6: Link CLIENT_VIEWER to Client 1010 + white-label branding + sample Deals & Notifications
  const client1010 = await prisma.client.findUnique({
    where: { orgId_code: { orgId: org.id, code: "1010" } },
  });
  const viewerUser = usersByEmail.get("viewer@vantascale.io");
  const repArjunId = usersByEmail.get("arjun.mehta@tarajglobal.io")!.id;
  const repPriyaId = usersByEmail.get("priya.nair@tarajglobal.io")!.id;

  if (client1010) {
    await prisma.client.update({
      where: { id: client1010.id },
      data: {
        portalTitle: "VantaScale Executive Command Portal",
        brandColorId: 1,
      },
    });
    if (viewerUser) {
      await prisma.user.update({
        where: { id: viewerUser.id },
        data: { clientId: client1010.id },
      });
    }
  }

  const existingDealCount = await prisma.deal.count({ where: { orgId: org.id } });
  if (existingDealCount === 0) {
    const orgContacts = await prisma.contact.findMany({
      where: { orgId: org.id },
      include: { bookings: { orderBy: { createdAt: "desc" }, take: 1 } },
      take: 4,
    });
    const stages: DealStage[] = [
      DealStage.MEETING_BOOKED,
      DealStage.PROPOSAL,
      DealStage.QUALIFIED,
      DealStage.CLOSED_WON,
    ];
    const values = [24000, 42000, 18500, 36000];
    const nextSteps = [
      "Send security architecture & InfoSec brief",
      "Walk through annual enterprise pricing with VP RevOps",
      "Confirm 15-rep sandbox pilot dates",
      "Kick off onboarding & calendar sync rollout",
    ];
    for (let i = 0; i < orgContacts.length; i++) {
      const contact = orgContacts[i]!;
      const ownerId = i % 2 === 0 ? repArjunId : repPriyaId;
      const dueDate = new Date(Date.now() + (i - 1) * 2 * 86_400_000);
      await prisma.contact.update({
        where: { id: contact.id },
        data: {
          leadOwnerId: ownerId,
          nextStepTitle: nextSteps[i] ?? "Follow up on meeting notes",
          nextStepDueAt: dueDate,
        },
      });
      await prisma.deal.create({
        data: {
          orgId: org.id,
          contactId: contact.id,
          clientId: contact.clientId,
          bookingId: contact.bookings[0]?.id ?? null,
          ownerUserId: ownerId,
          title: `${contact.company ?? contact.name} — Annual Rollout`,
          stage: stages[i] ?? DealStage.LEAD,
          valueUsd: values[i] ?? 20000,
          nextStepTitle: nextSteps[i] ?? "Send follow-up summary",
          nextStepDueAt: dueDate,
          notes: "Linked from DemandFlow Connect outbound campaign pipeline.",
        },
      });
    }
  }

  const existingNotifCount = await prisma.notification.count({
    where: { orgId: org.id, userId: adminId },
  });
  if (existingNotifCount === 0) {
    await prisma.notification.createMany({
      data: [
        {
          orgId: org.id,
          userId: adminId,
          type: NotificationType.NEW_BOOKING,
          title: "New enterprise demo booked",
          body: "Campaign 1010-02 booked a live discovery session with VantaScale Cloud.",
          href: "/calendar",
        },
        {
          orgId: org.id,
          userId: adminId,
          type: NotificationType.OVERDUE_ACTION_ITEM,
          title: "Action items due for follow-up",
          body: "Review pending meeting action items and approve AI MoM summaries.",
          href: "/follow-ups",
        },
      ],
    });
  }

  // 6. Audit Log entry
  await prisma.auditLog.create({
    data: {
      orgId: org.id,
      actorId: adminId,
      action: "system.seeded",
      entity: "Organization",
      entityId: org.id,
      details: {
        users: seedUsers.length,
        clients: seedClients.length,
        campaigns: seedCampaigns.length,
      },
    },
  });

  console.log(`Seed complete for organization "${org.name}" (${org.id}).`);
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
