import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { auth } from "@/auth";
import { AuthError } from "@/features/auth/server/permissions";
import {
  NotesServiceError,
  updateCampaignMomTemplateForActor,
} from "@/features/ai-mom/server/notes-service";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  try {
    const session = await auth();
    const { slug: campaignId } = await context.params;
    const body = await request.json();
    const updated = await updateCampaignMomTemplateForActor(
      session,
      campaignId,
      body,
    );
    return NextResponse.json(updated);
  } catch (err) {
    if (err instanceof AuthError || err instanceof NotesServiceError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    if (err instanceof ZodError) {
      return NextResponse.json(
        { error: "Invalid MoM template configuration", issues: err.flatten() },
        { status: 400 },
      );
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save MoM template" },
      { status: 500 },
    );
  }
}
