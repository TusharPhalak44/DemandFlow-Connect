"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FileText, Film, MessageSquare, Video } from "lucide-react";
import { PageTransition } from "@/components/motion/primitives";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge, StatusPill } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { BookingDetailSheet } from "@/features/bookings/components/booking-detail-sheet";
import type { CampaignColorId } from "@/lib/tokens";

export interface MeetingsHubRow {
  id: string;
  status: string;
  title: string;
  colorId: CampaignColorId;
  contactName: string;
  contactCompany: string | null;
  timeLabel: string;
  recordingsCount: number;
  messagesCount: number;
  readyRecordingId: string | null;
  hasMom: boolean;
  momApproved: boolean;
}

export function MeetingsHubClient({
  liveRooms,
  upcomingRooms,
  completedRooms,
  canViewRecordings,
  initialBookingId,
  viewerRole,
  viewerTimezone,
}: {
  liveRooms: MeetingsHubRow[];
  upcomingRooms: MeetingsHubRow[];
  completedRooms: MeetingsHubRow[];
  canViewRecordings: boolean;
  initialBookingId?: string | null;
  viewerRole: string;
  viewerTimezone: string;
}) {
  const router = useRouter();
  const [selectedBookingId, setSelectedBookingId] = React.useState<string | null>(
    initialBookingId ?? null,
  );

  const renderRow = (b: MeetingsHubRow) => {
    const isLive = b.status === "IN_PROGRESS";
    const isCompleted = b.status === "COMPLETED";

    return (
      <div
        key={b.id}
        data-campaign={b.colorId}
        className="surface-neu-inset camp-border-l flex flex-wrap items-center justify-between gap-3 rounded-control border border-border-subtle px-4 py-3"
      >
        <div className="flex min-w-0 items-center gap-3">
          <Avatar
            name={b.contactName}
            colorId={b.colorId}
            size="sm"
            online={isLive}
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="truncate text-sm font-semibold text-fg-primary">
                {b.contactName}
              </span>
              {b.contactCompany && (
                <span className="truncate text-xs text-fg-tertiary">
                  · {b.contactCompany}
                </span>
              )}
              {isLive && <StatusPill status="live" label="Live now" />}
              {b.hasMom && (
                <Badge
                  variant={b.momApproved ? "success" : "warning"}
                  className="text-[10px]"
                >
                  {b.momApproved ? "MoM Approved" : "MoM Draft"}
                </Badge>
              )}
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-fg-secondary">
              <span className="truncate">{b.title}</span>
              <span className="text-fg-tertiary">·</span>
              <span className="font-mono text-[11px] text-fg-tertiary tabular-nums">
                {b.timeLabel}
              </span>
            </div>
          </div>
        </div>

        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:shrink-0">
          {canViewRecordings && b.recordingsCount > 0 && (
            <Badge variant="accent" className="gap-1 text-[10px]">
              <Film className="h-3 w-3" strokeWidth={1.5} />
              {b.recordingsCount} rec
            </Badge>
          )}
          {b.messagesCount > 0 && (
            <Badge variant="neutral" className="gap-1 text-[10px]">
              <MessageSquare className="h-3 w-3" strokeWidth={1.5} />
              {b.messagesCount}
            </Badge>
          )}

          <Button
            type="button"
            size="sm"
            variant="secondary"
            className="gap-1.5"
            onClick={() => setSelectedBookingId(b.id)}
          >
            <FileText className="h-3.5 w-3.5" strokeWidth={1.5} />
            Notes &amp; MoM
          </Button>

          {!isCompleted ? (
            viewerRole !== "CLIENT_VIEWER" && (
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
            )
          ) : canViewRecordings && b.readyRecordingId ? (
            <Button asChild size="sm" variant="secondary" className="gap-1.5">
              <a
                href={`/api/recordings/${b.readyRecordingId}/download`}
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
            <Badge variant="accent">Video Rooms</Badge>
            {liveRooms.length > 0 && (
              <StatusPill status="live" label={`${liveRooms.length} live call`} />
            )}
          </div>
          <h1 className="mt-1.5 text-[26px] leading-[1.25] font-semibold tracking-[-0.025em] text-fg-primary">
            Meetings &amp; Video Rooms
          </h1>
          <p className="mt-0.5 text-sm text-fg-secondary">
            Launch host rooms with waiting-room admission, screen share, persistent chat, recordings, and AI meeting notes.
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
            <div className="py-6 text-center space-y-3">
              <p className="text-xs text-fg-tertiary">
                No scheduled meetings right now. Book a slot from Agent Desk or your public booking link.
              </p>
              {viewerRole !== "CLIENT_VIEWER" && (
                <div className="flex items-center justify-center gap-2">
                  <Button asChild size="sm" variant="secondary">
                    <Link href="/agent">Open Agent Desk</Link>
                  </Button>
                  <Button asChild size="sm" variant="secondary">
                    <Link href="/settings/meeting-types">Meeting Types</Link>
                  </Button>
                </div>
              )}
            </div>
          ) : (
            upcomingRooms.map(renderRow)
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle>Completed &amp; AI Notes ({completedRooms.length})</CardTitle>
          <CardDescription>
            Completed sessions with recordings, transcripts, and host-approved Minutes of Meeting.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {completedRooms.length === 0 ? (
            <p className="py-6 text-center text-xs text-fg-tertiary">
              Completed meetings, recordings, and AI notes will appear here.
            </p>
          ) : (
            completedRooms.map(renderRow)
          )}
        </CardContent>
      </Card>

      <BookingDetailSheet
        bookingId={selectedBookingId}
        viewerTimezone={viewerTimezone}
        initialTab="notes"
        onClose={() => setSelectedBookingId(null)}
        onMutated={() => router.refresh()}
      />
    </PageTransition>
  );
}
