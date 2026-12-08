import Link from "next/link";
import { redirect } from "next/navigation";
import { formatInTimeZone } from "date-fns-tz";
import { Film, MessageSquare, Video } from "lucide-react";
import { BookingStatus } from "@prisma/client";
import { auth } from "@/auth";
import { getPrisma } from "@/lib/db";
import { requireRole } from "@/features/auth/server/permissions";
import { PageTransition } from "@/components/motion/primitives";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge, StatusPill } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import type { CampaignColorId } from "@/lib/tokens";

export const dynamic = "force-dynamic";

export default async function MeetingsPage() {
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
  const prisma = getPrisma();

  const bookings = await prisma.booking.findMany({
    where: {
      orgId: actor.orgId,
      ...(actor.role === "REP" ? { hostUserId: actor.id } : {}),
      ...(actor.role === "CAMPAIGN_MANAGER"
        ? { campaign: { client: { managerId: actor.id } } }
        : {}),
    },
    orderBy: { startAt: "desc" },
    take: 30,
    include: {
      campaign: {
        select: { code: true, name: true, colorId: true, client: { select: { name: true } } },
      },
      meetingType: { select: { name: true, colorId: true } },
      host: { select: { name: true, email: true, timezone: true, avatarColor: true } },
      contact: { select: { name: true, email: true, company: true } },
      recordings: { orderBy: { startedAt: "desc" }, take: 1 },
      _count: { select: { roomMessages: true, recordings: true } },
    },
  });

  const liveRooms = bookings.filter((b) => b.status === BookingStatus.IN_PROGRESS);
  const upcomingRooms = bookings.filter(
    (b) => b.status === BookingStatus.CONFIRMED || b.status === BookingStatus.RESCHEDULED,
  );
  const completedRooms = bookings.filter((b) => b.status === BookingStatus.COMPLETED);

  const renderRow = (b: (typeof bookings)[number]) => {
    const title = b.campaign
      ? `${b.campaign.code} · ${b.campaign.name}`
      : b.meetingType?.name ?? "Scheduled Meeting";
    const colorId = ((b.campaign?.colorId ?? b.meetingType?.colorId ?? 1) % 12 || 1) as CampaignColorId;
    const isLive = b.status === BookingStatus.IN_PROGRESS;
    const isCompleted = b.status === BookingStatus.COMPLETED;

    return (
      <div
        key={b.id}
        data-campaign={colorId}
        className="camp-border-l flex flex-wrap items-center justify-between gap-3 rounded-control border border-border-subtle bg-surface/75 px-4 py-3"
      >
        <div className="flex min-w-0 items-center gap-3">
          <Avatar
            name={b.contact.name}
            colorId={colorId}
            size="sm"
            online={isLive}
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="truncate text-sm font-semibold text-fg-primary">
                {b.contact.name}
              </span>
              {b.contact.company && (
                <span className="truncate text-xs text-fg-tertiary">
                  · {b.contact.company}
                </span>
              )}
              {isLive && <StatusPill status="live" label="Live now" />}
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-fg-secondary">
              <span className="truncate">{title}</span>
              <span className="text-fg-tertiary">·</span>
              <span className="font-mono text-[11px] text-fg-tertiary tabular-nums">
                {formatInTimeZone(b.startAt, b.host.timezone, "EEE, MMM d · HH:mm")} –{" "}
                {formatInTimeZone(b.endAt, b.host.timezone, "HH:mm zzz")}
              </span>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {b._count.recordings > 0 && (
            <Badge variant="accent" className="gap-1 text-[10px]">
              <Film className="h-3 w-3" strokeWidth={1.5} />
              {b._count.recordings} rec
            </Badge>
          )}
          {b._count.roomMessages > 0 && (
            <Badge variant="neutral" className="gap-1 text-[10px]">
              <MessageSquare className="h-3 w-3" strokeWidth={1.5} />
              {b._count.roomMessages}
            </Badge>
          )}

          {!isCompleted ? (
            <Button
              asChild
              size="sm"
              variant={isLive ? "live" : "primary"}
              className="gap-1.5"
            >
              <Link href={`/room/${b.id}`}>
                <Video className="h-3.5 w-3.5" strokeWidth={1.75} />
                {isLive ? "Rejoin room" : "Join room"}
              </Link>
            </Button>
          ) : b.recordings[0]?.status === "READY" ? (
            <Button asChild size="sm" variant="secondary" className="gap-1.5">
              <a
                href={`/api/recordings/${b.recordings[0].id}/download`}
                target="_blank"
                rel="noreferrer"
              >
                <Film className="h-3.5 w-3.5" strokeWidth={1.5} />
                Recording
              </a>
            </Button>
          ) : (
            <Badge variant="success" className="text-[10px]">
              Completed
            </Badge>
          )}
        </div>
      </div>
    );
  };

  return (
    <PageTransition className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Badge variant="accent">LiveKit Video Rooms</Badge>
            {liveRooms.length > 0 && (
              <StatusPill status="live" label={`${liveRooms.length} live call`} />
            )}
          </div>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-[-0.025em] text-fg-primary">
            Meetings &amp; Video Rooms
          </h1>
          <p className="mt-0.5 text-sm text-fg-secondary">
            Launch host rooms with waiting-room admission, screen share, persistent chat, and Egress recording.
          </p>
        </div>

        <Button asChild size="sm" variant="secondary">
          <Link href="/calendar">Open Master Calendar</Link>
        </Button>
      </div>

      {liveRooms.length > 0 && (
        <Card className="border-live-border/60">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2">
              In Progress ({liveRooms.length})
            </CardTitle>
            <CardDescription>Active video rooms currently running.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">{liveRooms.map(renderRow)}</CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="pb-3">
          <CardTitle>Scheduled Rooms ({upcomingRooms.length})</CardTitle>
          <CardDescription>
            Rooms open automatically 10 minutes before start (hosts can open early).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {upcomingRooms.length === 0 ? (
            <p className="py-6 text-center text-xs text-fg-tertiary">
              No scheduled meetings right now. Book a slot from Agent Desk or Public Booking.
            </p>
          ) : (
            upcomingRooms.map(renderRow)
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle>Completed &amp; Recordings ({completedRooms.length})</CardTitle>
          <CardDescription>
            Completed sessions with linked recordings ready for Phase 5 AI MoM.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {completedRooms.length === 0 ? (
            <p className="py-6 text-center text-xs text-fg-tertiary">
              Completed meetings and saved recordings will appear here.
            </p>
          ) : (
            completedRooms.map(renderRow)
          )}
        </CardContent>
      </Card>
    </PageTransition>
  );
}
