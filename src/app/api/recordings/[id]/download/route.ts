import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { CampaignMemberRole, RecordingStorageProvider } from "@prisma/client";
import { auth } from "@/auth";
import { getPrisma } from "@/lib/db";
import { AuthError, requireRole } from "@/features/auth/server/permissions";
import { assertActorCanDownloadRecording } from "@/features/auth/server/rbac-scope";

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
      include: {
        booking: {
          select: {
            orgId: true,
            hostUserId: true,
            bookedByUserId: true,
            campaignId: true,
            campaign: {
              select: {
                clientId: true,
                client: { select: { managerId: true } },
              },
            },
          },
        },
      },
    });
    if (!rec || !rec.storageKey) {
      return NextResponse.json({ error: "Recording not found." }, { status: 404 });
    }

    let agentCampaignIds: string[] = [];
    if (actor.role === "AGENT") {
      const memberships = await prisma.campaignMember.findMany({
        where: { orgId: actor.orgId, userId: actor.id, memberRole: CampaignMemberRole.AGENT },
        select: { campaignId: true },
      });
      agentCampaignIds = memberships.map((m) => m.campaignId);
    }

    assertActorCanDownloadRecording(
      { actor, agentCampaignIds },
      {
        orgId: rec.booking.orgId,
        hostUserId: rec.booking.hostUserId,
        bookedByUserId: rec.booking.bookedByUserId,
        campaignId: rec.booking.campaignId,
        clientId: rec.booking.campaign?.clientId ?? null,
        clientManagerId: rec.booking.campaign?.client.managerId ?? null,
      },
    );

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
