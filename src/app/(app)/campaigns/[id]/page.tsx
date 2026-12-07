import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { getCampaignBuilderData } from "@/features/campaigns/server/campaign-service";
import { CampaignBuilder } from "@/features/campaigns/components/campaign-builder";

export const dynamic = "force-dynamic";

export default async function CampaignBuilderPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/signin?callbackUrl=/campaigns");

  const { id } = await params;
  const data = await getCampaignBuilderData(session, id);
  if (!data) notFound();

  return (
    <CampaignBuilder
      campaign={data.campaign}
      orgUsers={data.orgUsers}
      canEdit={data.canEdit}
    />
  );
}
