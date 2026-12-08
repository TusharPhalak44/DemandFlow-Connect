import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { AuthError } from "@/features/auth/server/permissions";
import {
  createMeetingType,
  listMeetingTypesForRep,
} from "@/features/meeting-types/server/meeting-type-service";

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    const userId = request.nextUrl.searchParams.get("userId");
    const data = await listMeetingTypesForRep(session, userId);
    return NextResponse.json(data);
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to list meeting types" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    const body = (await request.json()) as Record<string, unknown>;
    const targetUserId = typeof body.userId === "string" ? body.userId : undefined;
    const created = await createMeetingType(session, body as never, targetUserId);
    return NextResponse.json({ meetingType: created }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create meeting type" },
      { status: 400 },
    );
  }
}
