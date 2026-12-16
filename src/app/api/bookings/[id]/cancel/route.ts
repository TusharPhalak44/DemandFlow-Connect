import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { AuthError, requireRole } from "@/features/auth/server/permissions";
import {
  BookingNotFoundError,
  BookingStateError,
  cancelBookingAsUser,
} from "@/features/bookings/server/lifecycle-service";

const cancelBodySchema = z.object({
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
    const raw = await request.json().catch(() => ({}));
    const parsed = cancelBodySchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid cancel payload" },
        { status: 400 },
      );
    }

    const result = await cancelBookingAsUser({
      session,
      bookingId: id,
      reason: parsed.data.reason,
    });
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    if (err instanceof BookingStateError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    if (err instanceof BookingNotFoundError) {
      return NextResponse.json({ error: err.message }, { status: 404 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to cancel booking" },
      { status: 500 },
    );
  }
}
