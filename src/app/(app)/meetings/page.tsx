import { redirect } from "next/navigation";
import { formatInTimeZone } from "date-fns-tz";
import { BookingStatus, CampaignMemberRole } from "@prisma/client";
import { auth } from "@/auth";
import { getPrisma } from "@/lib/db";
import { requireRole } from "@/features/auth/server/permissions";
import { buildRoleBookingWhere } from "@/features/auth/server/rbac-scope";
import {
  MeetingsHubClient,
  type MeetingsHubRow,
} from "@/features/rooms/components/meetings-hub-client";
import type { CampaignColorId } from "@/lib/tokens";

export const dynamic = "force-dynamic";

export default async function MeetingsPage({
  searchParams,
}: {
  searchParams: Promise<{ bookingId?: string }>;
}) {
  const session = await auth();
  if (!session?.user) {
    redirect("/signin?callbackUrl=/meetings");
  }

  const actor = requireRole(session, [
    "ADMIN",
    "CAMPAIGN_MANAGER",
    "REP",
    "AGENT",
    "CLIENT_VIEWER",
  ]);
  const sp = await searchParams;
  const prisma = getPrisma();

  let assignedClientId: string | null = null;
  let agentCampaignIds: string[] = [];

  const actorUser = await prisma.user.findUnique({
    where: { id: actor.id },
    select: { clientId: true, timezone: true },
  });
  const viewerTimezone = actorUser?.timezone || "Asia/Kolkata";

  if (actor.role === "CLIENT_VIEWER") {
    assignedClientId = actorUser?.clientId ?? null;
  } else if (actor.role === "AGENT") {
    const memberships = await prisma.campaignMember.findMany({
      where: {
        orgId: actor.orgId,
        userId: actor.id,
        memberRole: CampaignMemberRole.AGENT,
      },
      select: { campaignId: true },
    });
    agentCampaignIds = memberships.map((m) => m.campaignId);
  }

  const bookingWhere = buildRoleBookingWhere({
    actor,
    assignedClientId,
    agentCampaignIds,
  });

  const bookings = await prisma.booking.findMany({
    where: bookingWhere,
    orderBy: { startAt: "desc" },
    take: 40,
    include: {
      campaign: {
        select: { code: true, name: true, colorId: true, client: { select: { name: true } } },
      },
      meetingType: { select: { name: true, colorId: true } },
      host: { select: { name: true, email: true, timezone: true, avatarColor: true } },
      contact: { select: { name: true, email: true, company: true } },
      recordings: { orderBy: { startedAt: "desc" }, take: 1 },
      mom: { select: { id: true, approvedAt: true } },
      _count: { select: { roomMessages: true, recordings: true } },
    },
  });

  const isClientViewer = actor.role === "CLIENT_VIEWER";
  const serialize = (b: (typeof bookings)[number]): MeetingsHubRow => {
    const title = b.campaign
      ? `${b.campaign.code} · ${b.campaign.name}`
      : b.meetingType?.name ?? "Scheduled Meeting";
    const colorId = (((b.campaign?.colorId ?? b.meetingType?.colorId ?? 1) - 1) % 12 + 1) as CampaignColorId;
    const visibleMom = b.mom && (!isClientViewer || Boolean(b.mom.approvedAt)) ? b.mom : null;
    const tz = b.host.timezone || "Asia/Kolkata";

    return {
      id: b.id,
      status: b.status,
      title,
      colorId,
      contactName: b.contact.name,
      contactCompany: b.contact.company,
      timeLabel: `${formatInTimeZone(b.startAt, tz, "EEE, MMM d · HH:mm")} – ${formatInTimeZone(b.endAt, tz, "HH:mm")} (${tz})`,
      recordingsCount: isClientViewer ? 0 : b._count.recordings,
      messagesCount: b._count.roomMessages,
      readyRecordingId:
        !isClientViewer && b.recordings[0]?.status === "READY"
          ? b.recordings[0].id
          : null,
      hasMom: Boolean(visibleMom),
      momApproved: Boolean(visibleMom?.approvedAt),
    };
  };

  const liveRooms = bookings
    .filter((b) => b.status === BookingStatus.IN_PROGRESS)
    .map(serialize);
  const upcomingRooms = bookings
    .filter(
      (b) => b.status === BookingStatus.CONFIRMED || b.status === BookingStatus.RESCHEDULED,
    )
    .map(serialize);
  const completedRooms = bookings
    .filter((b) => b.status === BookingStatus.COMPLETED)
    .map(serialize);

  return (
    <MeetingsHubClient
      liveRooms={liveRooms}
      upcomingRooms={upcomingRooms}
      completedRooms={completedRooms}
      canViewRecordings={!isClientViewer}
      initialBookingId={sp.bookingId ?? null}
      viewerRole={actor.role}
      viewerTimezone={viewerTimezone}
    />
  );
}
