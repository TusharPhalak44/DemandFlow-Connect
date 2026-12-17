import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";

if (!process.env.DATABASE_URL) {
  const envLocalPath = path.resolve(process.cwd(), ".env.local");
  if (fs.existsSync(envLocalPath) && typeof process.loadEnvFile === "function") {
    process.loadEnvFile(envLocalPath);
  }
}

const prisma = new PrismaClient();

async function main() {
  const org = await prisma.organization.findUnique({
    where: { slug: "taraj-global" },
    select: { id: true },
  });

  if (!org) {
    console.log("No taraj-global org found; nothing to clean.");
    return;
  }

  const qaUsers = await prisma.user.findMany({
    where: {
      orgId: org.id,
      OR: [
        { email: { startsWith: "qa-" } },
        { email: { endsWith: "@example.test" } },
      ],
    },
    select: { id: true, email: true },
  });
  const qaUserIds = qaUsers.map((u) => u.id);

  const qaClients = await prisma.client.findMany({
    where: {
      orgId: org.id,
      OR: [
        { code: "9999" },
        { name: { startsWith: "qa_" } },
        { name: "QA Test Client" },
      ],
    },
    select: { id: true, code: true },
  });
  const qaClientIds = qaClients.map((c) => c.id);

  const qaCampaigns = await prisma.campaign.findMany({
    where: {
      orgId: org.id,
      OR: [
        ...(qaClientIds.length > 0 ? [{ clientId: { in: qaClientIds } }] : []),
        { code: { startsWith: "9999-" } },
        { name: { startsWith: "qa_" } },
        { bookingSlug: { startsWith: "qa-" } },
      ],
    },
    select: { id: true },
  });
  const qaCampaignIds = qaCampaigns.map((c) => c.id);

  const qaContacts = await prisma.contact.findMany({
    where: {
      orgId: org.id,
      OR: [
        ...(qaClientIds.length > 0 ? [{ clientId: { in: qaClientIds } }] : []),
        { email: { startsWith: "qa-" } },
        { email: { endsWith: "@example.test" } },
        { name: { startsWith: "qa_" } },
        { company: { startsWith: "qa_" } },
      ],
    },
    select: { id: true },
  });
  const qaContactIds = qaContacts.map((c) => c.id);

  const qaBookings = await prisma.booking.findMany({
    where: {
      orgId: org.id,
      OR: [
        { manageToken: { startsWith: "qa_" } },
        ...(qaCampaignIds.length > 0 ? [{ campaignId: { in: qaCampaignIds } }] : []),
        ...(qaContactIds.length > 0 ? [{ contactId: { in: qaContactIds } }] : []),
        ...(qaUserIds.length > 0
          ? [
              { hostUserId: { in: qaUserIds } },
              { bookedByUserId: { in: qaUserIds } },
            ]
          : []),
      ],
    },
    select: { id: true },
  });
  const qaBookingIds = qaBookings.map((b) => b.id);

  // Clean dependent records in FK-safe order
  let deletedBookings = 0;
  if (qaBookingIds.length > 0) {
    await prisma.aiUsageLog.deleteMany({ where: { bookingId: { in: qaBookingIds } } });
    await prisma.aiProcessingJob.deleteMany({ where: { bookingId: { in: qaBookingIds } } });
    await prisma.meetingTranscript.deleteMany({ where: { bookingId: { in: qaBookingIds } } });
    await prisma.meetingMom.deleteMany({ where: { bookingId: { in: qaBookingIds } } });
    await prisma.bookingActionItem.deleteMany({ where: { bookingId: { in: qaBookingIds } } });
    await prisma.meetingRecording.deleteMany({ where: { bookingId: { in: qaBookingIds } } });
    await prisma.roomMessage.deleteMany({ where: { bookingId: { in: qaBookingIds } } });
    await prisma.roomLobbyEntry.deleteMany({ where: { bookingId: { in: qaBookingIds } } });
    await prisma.bookingReminder.deleteMany({ where: { bookingId: { in: qaBookingIds } } });
    await prisma.deal.deleteMany({ where: { bookingId: { in: qaBookingIds } } });
    const res = await prisma.booking.deleteMany({ where: { id: { in: qaBookingIds } } });
    deletedBookings = res.count;
  }

  const deletedDeals = await prisma.deal.deleteMany({
    where: {
      orgId: org.id,
      OR: [
        { title: { startsWith: "qa_" } },
        ...(qaClientIds.length > 0 ? [{ clientId: { in: qaClientIds } }] : []),
        ...(qaContactIds.length > 0 ? [{ contactId: { in: qaContactIds } }] : []),
        ...(qaUserIds.length > 0 ? [{ ownerUserId: { in: qaUserIds } }] : []),
      ],
    },
  });

  await prisma.slotHold.deleteMany({
    where: {
      orgId: org.id,
      OR: [
        { holdSessionId: { startsWith: "qa_" } },
        ...(qaCampaignIds.length > 0 ? [{ campaignId: { in: qaCampaignIds } }] : []),
        ...(qaUserIds.length > 0
          ? [{ hostUserId: { in: qaUserIds } }, { heldByUserId: { in: qaUserIds } }]
          : []),
      ],
    },
  });

  if (qaUserIds.length > 0) {
    await prisma.meetingType.deleteMany({ where: { userId: { in: qaUserIds } } });
    await prisma.notification.deleteMany({ where: { userId: { in: qaUserIds } } });
    await prisma.busyBlock.deleteMany({ where: { userId: { in: qaUserIds } } });
    await prisma.calendarConnection.deleteMany({ where: { userId: { in: qaUserIds } } });
    await prisma.auditLog.deleteMany({ where: { actorId: { in: qaUserIds } } });
  }

  let deletedCampaigns = 0;
  if (qaCampaignIds.length > 0) {
    await prisma.intakeField.deleteMany({ where: { campaignId: { in: qaCampaignIds } } });
    await prisma.campaignMember.deleteMany({ where: { campaignId: { in: qaCampaignIds } } });
    await prisma.campaignSlugHistory.deleteMany({ where: { campaignId: { in: qaCampaignIds } } });
    await prisma.campaignRules.deleteMany({ where: { campaignId: { in: qaCampaignIds } } });
    const res = await prisma.campaign.deleteMany({ where: { id: { in: qaCampaignIds } } });
    deletedCampaigns = res.count;
  }

  let deletedContacts = 0;
  if (qaContactIds.length > 0) {
    const res = await prisma.contact.deleteMany({ where: { id: { in: qaContactIds } } });
    deletedContacts = res.count;
  }

  let deletedClients = 0;
  if (qaClientIds.length > 0) {
    const res = await prisma.client.deleteMany({ where: { id: { in: qaClientIds } } });
    deletedClients = res.count;
  }

  let deletedUsers = 0;
  if (qaUserIds.length > 0) {
    const res = await prisma.user.deleteMany({ where: { id: { in: qaUserIds } } });
    deletedUsers = res.count;
  }

  console.log(
    JSON.stringify(
      {
        cleaned: true,
        deletedBookings,
        deletedDeals: deletedDeals.count,
        deletedCampaigns,
        deletedContacts,
        deletedClients,
        deletedUsers,
      },
      null,
      2,
    ),
  );
}

main()
  .catch((err) => {
    console.error("qa:cleanup failed:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
