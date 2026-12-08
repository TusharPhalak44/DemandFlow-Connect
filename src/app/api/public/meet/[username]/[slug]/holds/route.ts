import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  extractClientIp,
  publicHoldLimiter,
} from "@/features/public-booking/server/rate-limit";
import {
  PublicBookingError,
  createPublicSlotHold,
} from "@/features/public-booking/server/public-booking-service";

const holdSchema = z.object({
  startUtc: z.string().datetime(),
  endUtc: z.string().datetime(),
  holdSessionId: z.string().min(8).max(80),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ username: string; slug: string }> },
) {
  const ip = extractClientIp(request.headers);
  const limit = publicHoldLimiter.check(`hold:${ip}`);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many slot requests. Please wait a moment before trying again." },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSec) },
      },
    );
  }

  try {
    const { username, slug } = await context.params;
    const body = await request.json();
    const parsed = holdSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid hold request" },
        { status: 400 },
      );
    }

    const hold = await createPublicSlotHold({
      username,
      slug,
      startUtc: parsed.data.startUtc,
      endUtc: parsed.data.endUtc,
      holdSessionId: parsed.data.holdSessionId,
    });
    return NextResponse.json({ hold }, { status: 201 });
  } catch (err) {
    if (err instanceof PublicBookingError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not hold slot" },
      { status: 500 },
    );
  }
}
