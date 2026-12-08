import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { AuthError } from "@/features/auth/server/permissions";
import {
  getClientPortalData,
  PortalAccessError,
} from "@/features/portal/server/portal-service";

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    const clientId = request.nextUrl.searchParams.get("clientId");
    const data = await getClientPortalData(session, clientId);
    return NextResponse.json(data);
  } catch (err) {
    if (err instanceof AuthError || err instanceof PortalAccessError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load portal" },
      { status: 500 },
    );
  }
}
