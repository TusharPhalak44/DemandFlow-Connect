import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  extractClientIp,
  publicBookLimiter,
} from "@/features/public-booking/server/rate-limit";
import {
  PublicBookingError,
  confirmPublicBooking,
} from "@/features/public-booking/server/public-booking-service";

const bookSchema = z.object({
  startUtc: z.string().datetime(),
  endUtc: z.string().datetime(),
  holdSessionId: z.string().max(80).optional(),
  guestName: z.string().trim().min(2, "Please enter your name").max(120),
  guestEmail: z.string().trim().max(254),
  company: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(2000).optional(),
  intakeAnswers: z.record(z.string(), z.unknown()).optional(),
  viewerTimezone: z.string().trim().max(80).optional(),
  website: z.string().max(200).optional(), // Honeypot field
  turnstileToken: z.string().max(2048).optional(),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ username: string; slug: string }> },
) {
  const ip = extractClientIp(request.headers);
  const limit = publicBookLimiter.check(`book:${ip}`);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many booking attempts from this IP. Please try again later." },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSec) },
      },
    );
  }

  try {
    const { username, slug } = await context.params;
    const raw = await request.json();
    const parsed = bookSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid booking details" },
        { status: 400 },
      );
    }

    const result = await confirmPublicBooking({
      username,
      slug,
      startUtc: parsed.data.startUtc,
      endUtc: parsed.data.endUtc,
      holdSessionId: parsed.data.holdSessionId,
      guestName: parsed.data.guestName,
      guestEmail: parsed.data.guestEmail,
      company: parsed.data.company,
      notes: parsed.data.notes,
      intakeAnswers: parsed.data.intakeAnswers,
      viewerTimezone: parsed.data.viewerTimezone,
      honeypot: parsed.data.website,
      turnstileToken: parsed.data.turnstileToken,
      remoteIp: ip,
    });

    return NextResponse.json({ status: "confirmed", booking: result }, { status: 201 });
  } catch (err) {
    if (err instanceof PublicBookingError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Booking failed" },
      { status: 500 },
    );
  }
}
