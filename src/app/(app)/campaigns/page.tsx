import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { listOrgCampaigns } from "@/features/campaigns/server/campaign-service";
import { CampaignsDirectory } from "@/features/campaigns/components/campaigns-directory";

export const dynamic = "force-dynamic";

export default async function CampaignsPage() {
  const session = await auth();
  if (!session?.user) redirect("/signin?callbackUrl=/campaigns");

  const { campaigns, editableClients } = await listOrgCampaigns(session, true);
  return <CampaignsDirectory campaigns={campaigns} editableClients={editableClients} />;
}
