import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { AuthError } from "@/features/auth/server/permissions";
import { AccessDenied } from "@/features/auth/components/access-denied";
import { getAgentDashboardData } from "@/features/agent-dashboard/server/agent-dashboard-service";
import { AgentDashboardView } from "@/features/agent-dashboard/components/agent-dashboard-view";

export const dynamic = "force-dynamic";

export default async function AgentDashboardPage() {
  const session = await auth();
  if (!session?.user) {
    redirect("/signin?callbackUrl=/agent");
  }

  try {
    const data = await getAgentDashboardData(session);
    return <AgentDashboardView data={data} />;
  } catch (err) {
    if (err instanceof AuthError && err.status === 403) {
      return (
        <AccessDenied
          role={session.user.role}
          requiredRoles={["ADMIN", "CAMPAIGN_MANAGER", "REP", "AGENT"]}
          resource="Agent Desk"
        />
      );
    }
    throw err;
  }
}
