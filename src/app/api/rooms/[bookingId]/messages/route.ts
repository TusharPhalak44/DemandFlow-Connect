import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import {
  RoomAccessError,
  createRoomMessage,
  listRoomMessages,
} from "@/features/rooms/server/room-service";

const postSchema = z.object({
  guestToken: z.string().optional(),
  senderName: z.string().trim().max(120).optional(),
  body: z.string().max(4000).default(""),
  attachmentUrl: z.string().max(2048).optional(),
  attachmentName: z.string().max(200).optional(),
});

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ bookingId: string }> },
) {
  try {
    const session = await auth();
    const { bookingId } = await context.params;
    const guestToken = request.nextUrl.searchParams.get("guestToken");
    const messages = await listRoomMessages({ bookingId, session, guestToken });
    return NextResponse.json({ messages });
  } catch (err) {
    if (err instanceof RoomAccessError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load chat history" },
      { status: 500 },
    );
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ bookingId: string }> },
) {
  try {
    const session = await auth();
    const { bookingId } = await context.params;
    const raw = await request.json();
    const parsed = postSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid message" },
        { status: 400 },
      );
    }

    const message = await createRoomMessage({
      bookingId,
      session,
      guestToken: parsed.data.guestToken,
      senderName: parsed.data.senderName,
      body: parsed.data.body,
      attachmentUrl: parsed.data.attachmentUrl,
      attachmentName: parsed.data.attachmentName,
    });
    return NextResponse.json({ message }, { status: 201 });
  } catch (err) {
    if (err instanceof RoomAccessError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to post message" },
      { status: 500 },
    );
  }
}
