import { NextRequest, NextResponse } from "next/server";
import { handleGoogleWebhookNotification } from "@/features/calendar/server/calendar-service";

export async function POST(request: NextRequest) {
  const expectedToken = process.env.GOOGLE_WEBHOOK_SECRET?.trim();
  const incomingToken = request.headers.get("x-goog-channel-token");
  const channelId = request.headers.get("x-goog-channel-id");

  if (!expectedToken || !incomingToken || incomingToken !== expectedToken) {
    return NextResponse.json({ error: "Unauthorized webhook token" }, { status: 401 });
  }

  if (!channelId) {
    return NextResponse.json({ error: "Missing x-goog-channel-id" }, { status: 400 });
  }

  const result = await handleGoogleWebhookNotification(channelId);
  return NextResponse.json({ ok: true, ...result });
}
