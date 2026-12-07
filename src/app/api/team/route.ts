import { NextResponse } from "next/server";
import { auth } from "@/auth";
import {
  formatActionError,
  inviteOrgUser,
  listOrgTeam,
} from "@/features/team/server/team-service";

export async function GET() {
  try {
    const session = await auth();
    const result = await listOrgTeam(session);
    return NextResponse.json(result);
  } catch (err) {
    const formatted = formatActionError(err);
    return NextResponse.json({ error: formatted.error }, { status: formatted.status });
  }
}

export async function POST(request: Request) {
  try {
    const session = await auth();
    const body = await request.json();
    const user = await inviteOrgUser(session, body);
    return NextResponse.json({ user }, { status: 201 });
  } catch (err) {
    const formatted = formatActionError(err);
    return NextResponse.json({ error: formatted.error }, { status: formatted.status });
  }
}
