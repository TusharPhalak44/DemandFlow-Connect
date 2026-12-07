import { NextRequest, NextResponse } from "next/server";
import { getPublicBookingByToken } from "@/features/bookings/server/lifecycle-service";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ token: string }> },
) {
  try {
    const { token } = await context.params;
    const tz = request.nextUrl.searchParams.get("tz") ?? undefined;
    const result = await getPublicBookingByToken(decodeURIComponent(token), tz);
    if (!result.ok) {
      return NextResponse.json(
        { error: result.reason },
        { status: result.reason === "NOT_FOUND" ? 404 : 401 },
      );
    }
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load booking" },
      { status: 500 },
    );
  }
}
