import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthError } from "@/features/auth/server/permissions";
import {
  BookingNotFoundError,
  BookingStateError,
  cancelBookingByToken,
} from "@/features/bookings/server/lifecycle-service";

const bodySchema = z.object({
  reason: z.string().trim().max(500).optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ token: string }> },
) {
  try {
    const { token } = await context.params;
    const raw = await request.json().catch(() => ({}));
    const parsed = bodySchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid cancel payload" },
        { status: 400 },
      );
    }

    const result = await cancelBookingByToken({
      token: decodeURIComponent(token),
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
      { error: err instanceof Error ? err.message : "Cancellation failed" },
      { status: 500 },
    );
  }
}
