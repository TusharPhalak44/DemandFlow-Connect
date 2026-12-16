import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { AuthError, requireRole } from "@/features/auth/server/permissions";
import {
  BookingConflictError,
  BookingNotFoundError,
  BookingStateError,
  rescheduleBookingAsUser,
} from "@/features/bookings/server/lifecycle-service";

const rescheduleBodySchema = z.object({
  newStartUtc: z.string().datetime(),
  newEndUtc: z.string().datetime(),
  reason: z.string().trim().max(500).optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth();
    requireRole(session, ["ADMIN", "CAMPAIGN_MANAGER", "REP", "AGENT"]);
    const { id } = await context.params;
    const raw = await request.json();
    const parsed = rescheduleBodySchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid reschedule payload" },
        { status: 400 },
      );
    }

    const result = await rescheduleBookingAsUser({
      session,
      bookingId: id,
      newStartUtc: parsed.data.newStartUtc,
      newEndUtc: parsed.data.newEndUtc,
      reason: parsed.data.reason,
    });
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    if (err instanceof BookingConflictError) {
      return NextResponse.json({ error: err.message }, { status: 409 });
    }
    if (err instanceof BookingStateError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    if (err instanceof BookingNotFoundError) {
      return NextResponse.json({ error: err.message }, { status: 404 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to reschedule booking" },
      { status: 500 },
    );
  }
}
