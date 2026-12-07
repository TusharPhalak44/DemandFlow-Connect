"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { formatActionError } from "@/features/team/server/team-service";
import {
  archiveOrgCampaign,
  createOrgCampaign,
  rotateCampaignSlug,
  saveCampaignIntakeFields,
  updateCampaignBasics,
  updateCampaignLinkExpiry,
  updateCampaignRules,
  updateCampaignTeam,
} from "@/features/campaigns/server/campaign-service";
import type {
  CreateCampaignInput,
  SaveIntakeFieldsInput,
  UpdateCampaignBasicsInput,
  UpdateCampaignRulesInput,
  UpdateCampaignTeamInput,
  UpdateLinkExpiryInput,
} from "@/features/campaigns/lib/schemas";

export async function createCampaignAction(input: CreateCampaignInput) {
  try {
    const session = await auth();
    const campaign = await createOrgCampaign(session, input);
    revalidatePath("/campaigns");
    revalidatePath(`/clients/${input.clientId}`);
    return {
      ok: true as const,
      campaignId: campaign.id,
      code: campaign.code,
      bookingSlug: campaign.bookingSlug,
    };
  } catch (err) {
    return { ok: false as const, error: formatActionError(err).error };
  }
}

export async function updateCampaignBasicsAction(input: UpdateCampaignBasicsInput) {
  try {
    const session = await auth();
    await updateCampaignBasics(session, input);
    revalidatePath(`/campaigns/${input.campaignId}`);
    revalidatePath("/campaigns");
    return { ok: true as const };
  } catch (err) {
    return { ok: false as const, error: formatActionError(err).error };
  }
}

export async function updateCampaignTeamAction(input: UpdateCampaignTeamInput) {
  try {
    const session = await auth();
    await updateCampaignTeam(session, input);
    revalidatePath(`/campaigns/${input.campaignId}`);
    revalidatePath("/campaigns");
    return { ok: true as const };
  } catch (err) {
    return { ok: false as const, error: formatActionError(err).error };
  }
}

export async function updateCampaignRulesAction(input: UpdateCampaignRulesInput) {
  try {
    const session = await auth();
    await updateCampaignRules(session, input);
    revalidatePath(`/campaigns/${input.campaignId}`);
    return { ok: true as const };
  } catch (err) {
    return { ok: false as const, error: formatActionError(err).error };
  }
}

export async function saveCampaignIntakeFieldsAction(input: SaveIntakeFieldsInput) {
  try {
    const session = await auth();
    await saveCampaignIntakeFields(session, input);
    revalidatePath(`/campaigns/${input.campaignId}`);
    return { ok: true as const };
  } catch (err) {
    return { ok: false as const, error: formatActionError(err).error };
  }
}

export async function rotateCampaignSlugAction(campaignId: string) {
  try {
    const session = await auth();
    const res = await rotateCampaignSlug(session, campaignId);
    revalidatePath(`/campaigns/${campaignId}`);
    revalidatePath("/campaigns");
    return { ok: true as const, bookingSlug: res.bookingSlug };
  } catch (err) {
    return { ok: false as const, error: formatActionError(err).error };
  }
}

export async function updateCampaignLinkExpiryAction(input: UpdateLinkExpiryInput) {
  try {
    const session = await auth();
    const res = await updateCampaignLinkExpiry(session, input);
    revalidatePath(`/campaigns/${input.campaignId}`);
    return { ok: true as const, linkExpiresAt: res.linkExpiresAt };
  } catch (err) {
    return { ok: false as const, error: formatActionError(err).error };
  }
}

export async function archiveCampaignAction(campaignId: string) {
  try {
    const session = await auth();
    await archiveOrgCampaign(session, campaignId);
    revalidatePath("/campaigns");
    revalidatePath(`/campaigns/${campaignId}`);
    return { ok: true as const };
  } catch (err) {
    return { ok: false as const, error: formatActionError(err).error };
  }
}
