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
  MomTemplateType,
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

interface UsersFixture {
  organization: { slug: string; name: string };
  users: Array<{
    key: string;
    email: string;
    username: string | null;
    name: string;
    title: string;
    publicBio?: string;
    role: Role;
    timezone: string;
    avatarColor: number;
  }>;
}

interface CampaignRulesFixture {
  client: {
    code: string;
    name: string;
    industry: string;
    status: ClientStatus;
    portalTitle: string;
    brandColorId: number;
  };
  campaign: {
    code: string;
    name: string;
    bookingSlug: string;
    type: CampaignType;
    status: CampaignStatus;
    colorId: number;
    rules: {
      durationMin: number;
      bufferBefore: number;
      bufferAfter: number;
      minNoticeMin: number;
      maxDaysAhead: number;
      dailyCapPerRep: number;
      assignmentMode: AssignmentMode;
      timezone: string;
      blackoutDates: string[];
      workingHours: Record<string, { enabled: boolean; start: string; end: string }>;
    };
    intakeFields: Array<{
      label: string;
      type: IntakeFieldType;
      required: boolean;
      options: string[];
    }>;
  };
  meetingType: {
    slug: string;
    name: string;
    description: string;
    durationMin: number;
    locationType: MeetingLocationType;
    locationDetails: string;
    bufferBefore: number;
    bufferAfter: number;
    minNoticeMin: number;
    maxDaysAhead: number;
    dailyCap: number;
    colorId: number;
    intakeQuestions: Array<{
      id: string;
      label: string;
      type: string;
      required: boolean;
    }>;
  };
}

interface BookingInputsFixture {
  fixtureTranscript: {
    mom: {
      summary: string;
      keyPoints: string[];
      decisions: string[];
      objections: string[];
      nextSteps: string[];
      actionItems: Array<{
        title: string;
        ownerName: string;
        dueDate: string;
      }>;
      salesSignals: {
        budget: string;
        timeline: string;
        decisionMaker: string;
        sentiment: "POSITIVE" | "NEUTRAL" | "CAUTIOUS" | "NEGATIVE";
      };
    };
  };
}

function readJson<T>(relPath: string): T {
  const fullPath = path.resolve(process.cwd(), relPath);
  return JSON.parse(fs.readFileSync(fullPath, "utf8")) as T;
}

async function main() {
  const usersFixture = readJson<UsersFixture>("qa/fixtures/users.json");
  const rulesFixture = readJson<CampaignRulesFixture>("qa/fixtures/campaign-rules.json");
  const bookingFixture = readJson<BookingInputsFixture>("qa/fixtures/booking-inputs.json");

  const org = await prisma.organization.upsert({
    where: { slug: usersFixture.organization.slug },
    update: {},
    create: {
      slug: usersFixture.organization.slug,
      name: usersFixture.organization.name,
      defaultTimezone: "Asia/Kolkata",
      branding: {
        productName: "DemandFlow Connect",
        tagline: "One Platform. Every Meeting. Every Opportunity.",
        accentToken: "--accent",
      },
    },
  });

  // 1. Upsert QA Users (one per role)
  const qaUsersByKey = new Map<string, { id: string; email: string; name: string }>();
  for (const u of usersFixture.users) {
    const user = await prisma.user.upsert({
      where: { email: u.email },
      update: {
        orgId: org.id,
        username: u.username,
        name: u.name,
        title: u.title,
        publicBio: u.publicBio ?? null,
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
        publicBio: u.publicBio ?? null,
        role: u.role,
        status: UserStatus.ACTIVE,
        timezone: u.timezone,
        avatarColor: u.avatarColor,
        emailVerified: new Date(),
      },
    });
    qaUsersByKey.set(u.key, { id: user.id, email: user.email, name: user.name ?? user.email });
  }

  const qaManager = qaUsersByKey.get("manager")!;
  const qaRep = qaUsersByKey.get("rep")!;
  const qaAgent = qaUsersByKey.get("agent")!;
  const qaClientViewer = qaUsersByKey.get("clientViewer")!;

  // 2. Upsert QA Client 9999
  const qaClient = await prisma.client.upsert({
    where: { orgId_code: { orgId: org.id, code: rulesFixture.client.code } },
    update: {
      name: rulesFixture.client.name,
      industry: rulesFixture.client.industry,
      status: rulesFixture.client.status,
      portalTitle: rulesFixture.client.portalTitle,
      brandColorId: rulesFixture.client.brandColorId,
      managerId: qaManager.id,
      leadOwnerId: qaRep.id,
      archivedAt: null,
    },
    create: {
      orgId: org.id,
      code: rulesFixture.client.code,
      name: rulesFixture.client.name,
      industry: rulesFixture.client.industry,
      status: rulesFixture.client.status,
      portalTitle: rulesFixture.client.portalTitle,
      brandColorId: rulesFixture.client.brandColorId,
      managerId: qaManager.id,
      leadOwnerId: qaRep.id,
    },
  });

  // Scope QA CLIENT_VIEWER strictly to Client 9999
  await prisma.user.update({
    where: { id: qaClientViewer.id },
    data: { clientId: qaClient.id },
  });

  // 3. Upsert QA Campaign 9999-01
  const now = new Date();
  const qaCampaign = await prisma.campaign.upsert({
    where: { orgId_code: { orgId: org.id, code: rulesFixture.campaign.code } },
    update: {
      clientId: qaClient.id,
      name: rulesFixture.campaign.name,
      bookingSlug: rulesFixture.campaign.bookingSlug,
      type: rulesFixture.campaign.type,
      status: rulesFixture.campaign.status,
      colorId: rulesFixture.campaign.colorId,
      momTemplateType: MomTemplateType.DISCOVERY,
      archivedAt: null,
    },
    create: {
      orgId: org.id,
      clientId: qaClient.id,
      code: rulesFixture.campaign.code,
      name: rulesFixture.campaign.name,
      bookingSlug: rulesFixture.campaign.bookingSlug,
      type: rulesFixture.campaign.type,
      status: rulesFixture.campaign.status,
      startDate: new Date(now.getTime() - 7 * 86_400_000),
      colorId: rulesFixture.campaign.colorId,
      momTemplateType: MomTemplateType.DISCOVERY,
    },
  });

  // Remove stale slug history rows pointing at QA bookingSlug if slug was rotated during previous runs
  await prisma.campaignSlugHistory.deleteMany({
    where: { campaignId: qaCampaign.id },
  });

  await prisma.campaignRules.upsert({
    where: { campaignId: qaCampaign.id },
    update: {
      durationMin: rulesFixture.campaign.rules.durationMin,
      bufferBefore: rulesFixture.campaign.rules.bufferBefore,
      bufferAfter: rulesFixture.campaign.rules.bufferAfter,
      minNoticeMin: rulesFixture.campaign.rules.minNoticeMin,
      maxDaysAhead: rulesFixture.campaign.rules.maxDaysAhead,
      dailyCapPerRep: rulesFixture.campaign.rules.dailyCapPerRep,
      assignmentMode: rulesFixture.campaign.rules.assignmentMode,
      timezone: rulesFixture.campaign.rules.timezone,
      blackoutDates: rulesFixture.campaign.rules.blackoutDates,
      workingHours: rulesFixture.campaign.rules.workingHours,
    },
    create: {
      orgId: org.id,
      campaignId: qaCampaign.id,
      durationMin: rulesFixture.campaign.rules.durationMin,
      bufferBefore: rulesFixture.campaign.rules.bufferBefore,
      bufferAfter: rulesFixture.campaign.rules.bufferAfter,
      minNoticeMin: rulesFixture.campaign.rules.minNoticeMin,
      maxDaysAhead: rulesFixture.campaign.rules.maxDaysAhead,
      dailyCapPerRep: rulesFixture.campaign.rules.dailyCapPerRep,
      assignmentMode: rulesFixture.campaign.rules.assignmentMode,
      timezone: rulesFixture.campaign.rules.timezone,
      blackoutDates: rulesFixture.campaign.rules.blackoutDates,
      workingHours: rulesFixture.campaign.rules.workingHours,
    },
  });

  await prisma.campaignMember.upsert({
    where: {
      campaignId_userId_memberRole: {
        campaignId: qaCampaign.id,
        userId: qaRep.id,
        memberRole: CampaignMemberRole.REP,
      },
    },
    update: { weight: 1 },
    create: {
      orgId: org.id,
      campaignId: qaCampaign.id,
      userId: qaRep.id,
      memberRole: CampaignMemberRole.REP,
      weight: 1,
    },
  });

  await prisma.campaignMember.upsert({
    where: {
      campaignId_userId_memberRole: {
        campaignId: qaCampaign.id,
        userId: qaAgent.id,
        memberRole: CampaignMemberRole.AGENT,
      },
    },
    update: { weight: 1 },
    create: {
      orgId: org.id,
      campaignId: qaCampaign.id,
      userId: qaAgent.id,
      memberRole: CampaignMemberRole.AGENT,
      weight: 1,
    },
  });

  // Replace intake fields cleanly for the QA campaign
  await prisma.intakeField.deleteMany({ where: { campaignId: qaCampaign.id } });
  for (let i = 0; i < rulesFixture.campaign.intakeFields.length; i++) {
    const field = rulesFixture.campaign.intakeFields[i]!;
    await prisma.intakeField.create({
      data: {
        orgId: org.id,
        campaignId: qaCampaign.id,
        label: field.label,
        type: field.type,
        required: field.required,
        options: field.options,
        order: i,
      },
    });
  }

  // 4. Upsert QA MeetingType for /meet/qa-rep/qa-discovery-30
  const mt = rulesFixture.meetingType;
  await prisma.meetingType.upsert({
    where: { userId_slug: { userId: qaRep.id, slug: mt.slug } },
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
      workingHours: rulesFixture.campaign.rules.workingHours,
      intakeQuestions: mt.intakeQuestions,
      active: true,
    },
    create: {
      orgId: org.id,
      userId: qaRep.id,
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
      workingHours: rulesFixture.campaign.rules.workingHours,
      intakeQuestions: mt.intakeQuestions,
      active: true,
    },
  });

  // 5. Seed deterministic QA Contacts & Bookings for Room, MoM, Follow-ups, Sales & Portal E2E tests
  async function ensureContact(email: string, name: string, company: string) {
    const existing = await prisma.contact.findFirst({
      where: { orgId: org.id, email },
    });
    if (existing) {
      return prisma.contact.update({
        where: { id: existing.id },
        data: {
          clientId: qaClient.id,
          name,
          company,
          leadOwnerId: qaRep.id,
        },
      });
    }
    return prisma.contact.create({
      data: {
        orgId: org.id,
        clientId: qaClient.id,
        email,
        name,
        company,
        leadOwnerId: qaRep.id,
        nextStepTitle: "qa_Complete technical verification",
        nextStepDueAt: new Date(now.getTime() + 3 * 86_400_000),
      },
    });
  }

  const roomContact = await ensureContact(
    "qa-prospect-meeting@example.test",
    "qa_Prospect Room",
    "qa_Room Test Corp",
  );
  const momContact = await ensureContact(
    "qa-prospect-mom@example.test",
    "qa_Prospect MoM",
    "qa_MoM Enterprise",
  );
  const portalContact = await ensureContact(
    "qa-prospect-portal@example.test",
    "qa_Prospect Portal",
    "qa_Portal Co",
  );

  // Clean prior seeded room messages/lobby for deterministic room booking state
  const roomBooking = await prisma.booking.upsert({
    where: { manageToken: "qa_manage_token_room_01" },
    update: {
      orgId: org.id,
      campaignId: qaCampaign.id,
      hostUserId: qaRep.id,
      bookedByUserId: qaAgent.id,
      contactId: roomContact.id,
      startAt: new Date(now.getTime() + 5 * 60_000),
      endAt: new Date(now.getTime() + 35 * 60_000),
      status: BookingStatus.CONFIRMED,
      aiConsentGranted: true,
      aiConsentGrantedAt: now,
      aiConsentGrantedByUserId: qaRep.id,
      roomStartedAt: null,
      roomEndedAt: null,
    },
    create: {
      orgId: org.id,
      campaignId: qaCampaign.id,
      hostUserId: qaRep.id,
      bookedByUserId: qaAgent.id,
      contactId: roomContact.id,
      startAt: new Date(now.getTime() + 5 * 60_000),
      endAt: new Date(now.getTime() + 35 * 60_000),
      status: BookingStatus.CONFIRMED,
      prospectTimezone: "Asia/Kolkata",
      manageToken: "qa_manage_token_room_01",
      aiConsentGranted: true,
      aiConsentGrantedAt: now,
      aiConsentGrantedByUserId: qaRep.id,
      intakeAnswers: {
        "qa_Company Size": "51-200",
        "qa_Primary Goal": "qa_Live room QA",
      },
    },
  });

  await prisma.roomLobbyEntry.deleteMany({ where: { bookingId: roomBooking.id } });
  await prisma.roomMessage.deleteMany({ where: { bookingId: roomBooking.id } });

  const momBooking = await prisma.booking.upsert({
    where: { manageToken: "qa_manage_token_mom_01" },
    update: {
      orgId: org.id,
      campaignId: qaCampaign.id,
      hostUserId: qaRep.id,
      bookedByUserId: qaAgent.id,
      contactId: momContact.id,
      startAt: new Date(now.getTime() - 2 * 3_600_000),
      endAt: new Date(now.getTime() - 90 * 60_000),
      status: BookingStatus.COMPLETED,
      aiConsentGranted: true,
      aiConsentGrantedAt: new Date(now.getTime() - 2 * 3_600_000),
      aiConsentGrantedByUserId: qaRep.id,
      roomStartedAt: new Date(now.getTime() - 2 * 3_600_000),
      roomEndedAt: new Date(now.getTime() - 90 * 60_000),
    },
    create: {
      orgId: org.id,
      campaignId: qaCampaign.id,
      hostUserId: qaRep.id,
      bookedByUserId: qaAgent.id,
      contactId: momContact.id,
      startAt: new Date(now.getTime() - 2 * 3_600_000),
      endAt: new Date(now.getTime() - 90 * 60_000),
      status: BookingStatus.COMPLETED,
      prospectTimezone: "UTC",
      manageToken: "qa_manage_token_mom_01",
      aiConsentGranted: true,
      aiConsentGrantedAt: new Date(now.getTime() - 2 * 3_600_000),
      aiConsentGrantedByUserId: qaRep.id,
      roomStartedAt: new Date(now.getTime() - 2 * 3_600_000),
      roomEndedAt: new Date(now.getTime() - 90 * 60_000),
      intakeAnswers: {
        "qa_Company Size": "201-1000",
        "qa_Primary Goal": "qa_MoM & Export verification",
      },
    },
  });

  await prisma.meetingTranscript.upsert({
    where: { bookingId: momBooking.id },
    update: {
      language: "en-IN",
      provider: "mock",
      piiRedacted: false,
      speakerMap: { "0": qaRep.name, "1": momContact.name },
      segments: [
        {
          id: "qa-seg-1",
          speakerId: "0",
          speakerName: qaRep.name,
          startSec: 5,
          endSec: 17,
          text: "Thanks for joining this QA discovery walkthrough.",
          language: "en-IN",
        },
        {
          id: "qa-seg-2",
          speakerId: "1",
          speakerName: momContact.name,
          startSec: 18,
          endSec: 33,
          text: "We need reliable booking routing for 40 SDRs by Q2.",
          language: "en-IN",
        },
        {
          id: "qa-seg-3",
          speakerId: "0",
          speakerName: qaRep.name,
          startSec: 34,
          endSec: 49,
          text: "Let's schedule the InfoSec security review next Tuesday.",
          language: "en-IN",
        },
      ],
      fullText:
        `[00:05] ${qaRep.name}: Thanks for joining this QA discovery walkthrough.\n` +
        `[00:18] ${momContact.name}: We need reliable booking routing for 40 SDRs by Q2.\n` +
        `[00:34] ${qaRep.name}: Let's schedule the InfoSec security review next Tuesday.`,
      durationSec: 49,
    },
    create: {
      orgId: org.id,
      bookingId: momBooking.id,
      language: "en-IN",
      provider: "mock",
      piiRedacted: false,
      speakerMap: { "0": qaRep.name, "1": momContact.name },
      segments: [
        {
          id: "qa-seg-1",
          speakerId: "0",
          speakerName: qaRep.name,
          startSec: 5,
          endSec: 17,
          text: "Thanks for joining this QA discovery walkthrough.",
          language: "en-IN",
        },
        {
          id: "qa-seg-2",
          speakerId: "1",
          speakerName: momContact.name,
          startSec: 18,
          endSec: 33,
          text: "We need reliable booking routing for 40 SDRs by Q2.",
          language: "en-IN",
        },
        {
          id: "qa-seg-3",
          speakerId: "0",
          speakerName: qaRep.name,
          startSec: 34,
          endSec: 49,
          text: "Let's schedule the InfoSec security review next Tuesday.",
          language: "en-IN",
        },
      ],
      fullText:
        `[00:05] ${qaRep.name}: Thanks for joining this QA discovery walkthrough.\n` +
        `[00:18] ${momContact.name}: We need reliable booking routing for 40 SDRs by Q2.\n` +
        `[00:34] ${qaRep.name}: Let's schedule the InfoSec security review next Tuesday.`,
      durationSec: 49,
    },
  });

  const momData = bookingFixture.fixtureTranscript.mom;
  await prisma.meetingMom.upsert({
    where: { bookingId: momBooking.id },
    update: {
      provider: "mock",
      model: "qa-fixture",
      templateUsed: "DISCOVERY",
      summary: momData.summary,
      keyPoints: momData.keyPoints,
      decisions: momData.decisions,
      objections: momData.objections,
      nextSteps: momData.nextSteps,
      salesSignals: momData.salesSignals,
      approvedAt: null,
      approvedByUserId: null,
    },
    create: {
      orgId: org.id,
      bookingId: momBooking.id,
      provider: "mock",
      model: "qa-fixture",
      templateUsed: "DISCOVERY",
      summary: momData.summary,
      keyPoints: momData.keyPoints,
      decisions: momData.decisions,
      objections: momData.objections,
      nextSteps: momData.nextSteps,
      salesSignals: momData.salesSignals,
    },
  });

  await prisma.bookingActionItem.deleteMany({ where: { bookingId: momBooking.id } });
  for (const item of momData.actionItems) {
    await prisma.bookingActionItem.create({
      data: {
        orgId: org.id,
        bookingId: momBooking.id,
        title: item.title,
        ownerName: item.ownerName,
        dueDate: new Date(`${item.dueDate}T12:00:00.000Z`),
        completed: false,
      },
    });
  }

  // Approved Portal booking + MoM so CLIENT_VIEWER portal always has an approved recap
  const portalBooking = await prisma.booking.upsert({
    where: { manageToken: "qa_manage_token_portal_01" },
    update: {
      orgId: org.id,
      campaignId: qaCampaign.id,
      hostUserId: qaRep.id,
      bookedByUserId: qaAgent.id,
      contactId: portalContact.id,
      startAt: new Date(now.getTime() - 26 * 3_600_000),
      endAt: new Date(now.getTime() - 25.5 * 3_600_000),
      status: BookingStatus.COMPLETED,
      aiConsentGranted: true,
      aiConsentGrantedAt: new Date(now.getTime() - 26 * 3_600_000),
      aiConsentGrantedByUserId: qaRep.id,
    },
    create: {
      orgId: org.id,
      campaignId: qaCampaign.id,
      hostUserId: qaRep.id,
      bookedByUserId: qaAgent.id,
      contactId: portalContact.id,
      startAt: new Date(now.getTime() - 26 * 3_600_000),
      endAt: new Date(now.getTime() - 25.5 * 3_600_000),
      status: BookingStatus.COMPLETED,
      prospectTimezone: "UTC",
      manageToken: "qa_manage_token_portal_01",
      aiConsentGranted: true,
      aiConsentGrantedAt: new Date(now.getTime() - 26 * 3_600_000),
      aiConsentGrantedByUserId: qaRep.id,
      intakeAnswers: {
        "qa_Company Size": "1000+",
        "qa_Primary Goal": "qa_Client portal approved MoM visibility",
      },
    },
  });

  await prisma.meetingMom.upsert({
    where: { bookingId: portalBooking.id },
    update: {
      summary: "qa_Approved Client Portal summary for QA Test Client.",
      approvedAt: now,
      approvedByUserId: qaRep.id,
    },
    create: {
      orgId: org.id,
      bookingId: portalBooking.id,
      provider: "mock",
      model: "qa-fixture",
      templateUsed: "DISCOVERY",
      summary: "qa_Approved Client Portal summary for QA Test Client.",
      keyPoints: ["qa_Approved client portal deliverable"],
      decisions: ["qa_Pilot approved"],
      objections: ["qa_Internal confidential pricing objection — must stay hidden from client viewer"],
      nextSteps: ["qa_Launch QA client portal verification"],
      salesSignals: momData.salesSignals,
      approvedAt: now,
      approvedByUserId: qaRep.id,
    },
  });

  // Upsert one QA Deal linked to Client 9999
  const existingDeal = await prisma.deal.findFirst({
    where: { orgId: org.id, clientId: qaClient.id, title: "qa_Pipeline Deal Alpha" },
  });
  if (!existingDeal) {
    await prisma.deal.create({
      data: {
        orgId: org.id,
        contactId: momContact.id,
        clientId: qaClient.id,
        bookingId: momBooking.id,
        ownerUserId: qaRep.id,
        title: "qa_Pipeline Deal Alpha",
        stage: DealStage.QUALIFIED,
        valueUsd: 25000,
        nextStepTitle: "qa_Confirm pilot contract",
        nextStepDueAt: new Date(now.getTime() + 4 * 86_400_000),
      },
    });
  }

  console.log(
    JSON.stringify(
      {
        seeded: true,
        orgId: org.id,
        clientCode: qaClient.code,
        campaignCode: qaCampaign.code,
        bookingSlug: qaCampaign.bookingSlug,
        roomBookingId: roomBooking.id,
        momBookingId: momBooking.id,
        portalBookingId: portalBooking.id,
        users: Array.from(qaUsersByKey.values()).map((u) => u.email),
      },
      null,
      2,
    ),
  );
}

main()
  .catch((err) => {
    console.error("seed-qa failed:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
