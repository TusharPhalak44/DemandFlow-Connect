import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { RecordingStorageProvider } from "@prisma/client";
import { auth } from "@/auth";
import { getPrisma } from "@/lib/db";
import { AuthError, requireRole } from "@/features/auth/server/permissions";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth();
    const actor = requireRole(session, [
      "ADMIN",
      "CAMPAIGN_MANAGER",
      "REP",
      "AGENT",
      "CLIENT_VIEWER",
    ]);
    const { id } = await context.params;
    const prisma = getPrisma();

    const rec = await prisma.meetingRecording.findFirst({
      where: { id, orgId: actor.orgId },
    });
    if (!rec || !rec.storageKey) {
      return NextResponse.json({ error: "Recording not found." }, { status: 404 });
    }

    if (rec.storageProvider === RecordingStorageProvider.S3 && rec.playbackUrl) {
      return NextResponse.redirect(rec.playbackUrl);
    }

    // Safe local storage resolution (prevent path traversal)
    const storageRoot = path.resolve(process.cwd(), "storage");
    const absPath = path.resolve(storageRoot, rec.storageKey);
    if (!absPath.startsWith(storageRoot)) {
      return NextResponse.json({ error: "Invalid storage path." }, { status: 400 });
    }

    const bytes = await fs.readFile(absPath);
    const filename = path.basename(absPath);
    return new NextResponse(bytes, {
      status: 200,
      headers: {
        "Content-Type": rec.mimeType || "application/octet-stream",
        "Content-Disposition": `inline; filename="${filename}"`,
        "Cache-Control": "private, max-age=300",
      },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Recording file is unavailable." },
      { status: 404 },
    );
  }
}
