import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { AuthError, requireRole } from "@/features/auth/server/permissions";
import {
  BookingNotFoundError,
  BookingStateError,
  updateBookingOutcomeAsUser,
} from "@/features/bookings/server/lifecycle-service";

const outcomeBodySchema = z.object({
  outcome: z.enum(["COMPLETED", "NO_SHOW"]),
  notes: z.string().trim().max(1000).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth();
    requireRole(session, ["ADMIN", "CAMPAIGN_MANAGER", "REP", "AGENT"]);
    const { id } = await context.params;
    const raw = await request.json();
    const parsed = outcomeBodySchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid outcome payload" },
        { status: 400 },
      );
    }

    const result = await updateBookingOutcomeAsUser({
      session,
      bookingId: id,
      outcome: parsed.data.outcome,
      notes: parsed.data.notes,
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
      { error: err instanceof Error ? err.message : "Failed to update booking status" },
      { status: 500 },
    );
  }
}
