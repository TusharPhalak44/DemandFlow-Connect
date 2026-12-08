import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { auth } from "@/auth";
import { BrandWordmark } from "@/components/shell/brand-mark";
import { Button } from "@/components/ui/button";
import {
  RoomAccessError,
  getRoomBootstrapData,
} from "@/features/rooms/server/room-service";
import { MeetingRoomExperience } from "@/features/rooms/components/meeting-room-experience";

export const dynamic = "force-dynamic";

export default async function MeetingRoomPage({
  params,
  searchParams,
}: {
  params: Promise<{ bookingId: string }>;
  searchParams: Promise<{ guestToken?: string }>;
}) {
  const { bookingId } = await params;
  const sp = await searchParams;
  const session = await auth();

  try {
    const data = await getRoomBootstrapData({
      bookingId,
      session,
      guestToken: sp.guestToken,
    });
    return (
      <MeetingRoomExperience
        initialData={data}
        guestToken={sp.guestToken}
      />
    );
  } catch (err) {
    const message =
      err instanceof RoomAccessError
        ? err.message
        : "Unable to open this video meeting room.";

    return (
      <div className="hero-glow flex min-h-screen flex-col bg-canvas text-fg-primary">
        <header className="mx-auto flex h-14 w-full max-w-4xl items-center justify-between px-4 sm:px-6">
          <BrandWordmark iconSize={24} />
        </header>
        <main className="mx-auto flex w-full max-w-md flex-1 items-center px-4 py-12">
          <div className="surface-glass w-full rounded-card border border-border-default p-6 text-center">
            <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-warning-soft text-warning">
              <AlertTriangle className="h-5 w-5" strokeWidth={1.5} />
            </div>
            <h1 className="text-lg font-semibold text-fg-primary">
              Cannot access meeting room
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-fg-secondary">
              {message}
            </p>
            <div className="mt-5 flex justify-center gap-2">
              <Button asChild size="sm" variant="secondary">
                <Link href={`/signin?callbackUrl=${encodeURIComponent(`/room/${bookingId}`)}`}>
                  Host sign in
                </Link>
              </Button>
            </div>
          </div>
        </main>
        <footer className="py-5 text-center text-[11px] text-fg-tertiary">
          DemandFlow Connect · One Platform. Every Meeting. Every Opportunity.
        </footer>
      </div>
    );
  }
}
