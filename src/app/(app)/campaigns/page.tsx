import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { AuthError } from "@/features/auth/server/permissions";
import { AccessDenied } from "@/features/auth/components/access-denied";
import { listOrgCampaigns } from "@/features/campaigns/server/campaign-service";
import { CampaignsDirectory } from "@/features/campaigns/components/campaigns-directory";

export const dynamic = "force-dynamic";

export default async function CampaignsPage() {
  const session = await auth();
  if (!session?.user) redirect("/signin?callbackUrl=/campaigns");

  try {
    const { campaigns, editableClients } = await listOrgCampaigns(session, true);
    return <CampaignsDirectory campaigns={campaigns} editableClients={editableClients} />;
  } catch (err) {
    if (err instanceof AuthError && err.status === 403) {
      return (
        <AccessDenied
          role={session.user.role}
          requiredRoles={["ADMIN", "CAMPAIGN_MANAGER", "REP", "AGENT"]}
          resource="Campaigns"
        />
      );
    }
    throw err;
  }
}
