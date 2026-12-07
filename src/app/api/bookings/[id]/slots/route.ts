import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { AuthError, requireRole } from "@/features/auth/server/permissions";
import {
  BookingNotFoundError,
  getBookingDetailForActor,
  getRescheduleSlotsForBooking,
} from "@/features/bookings/server/lifecycle-service";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth();
    const actor = requireRole(session, ["ADMIN", "CAMPAIGN_MANAGER", "REP", "AGENT"]);
    const { id } = await context.params;
    // Enforce org + role access to this booking first
    await getBookingDetailForActor(session, id);

    const tz = request.nextUrl.searchParams.get("tz") ?? undefined;
    const slots = await getRescheduleSlotsForBooking({
      orgId: actor.orgId,
      bookingId: id,
      viewerTimezone: tz,
    });
    return NextResponse.json(slots);
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    if (err instanceof BookingNotFoundError) {
      return NextResponse.json({ error: err.message }, { status: 404 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to compute reschedule slots" },
      { status: 500 },
    );
  }
}
