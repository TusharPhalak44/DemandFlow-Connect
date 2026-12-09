import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { AuthError } from "@/features/auth/server/permissions";
import { AccessDenied } from "@/features/auth/components/access-denied";
import { listOrgClients } from "@/features/clients/server/client-service";
import { ClientsTableView } from "@/features/clients/components/clients-table-view";

export const dynamic = "force-dynamic";

export default async function ClientsPage() {
  const session = await auth();
  if (!session?.user) redirect("/signin?callbackUrl=/clients");

  try {
    const { actor, clients, managers, reps } = await listOrgClients(session, true);

    return (
      <ClientsTableView
        clients={clients}
        managers={managers}
        reps={reps}
        canCreate={actor.role === "ADMIN" || actor.role === "CAMPAIGN_MANAGER"}
        isAdmin={actor.role === "ADMIN"}
      />
    );
  } catch (err) {
    if (err instanceof AuthError && err.status === 403) {
      return (
        <AccessDenied
          role={session.user.role}
          requiredRoles={["ADMIN", "CAMPAIGN_MANAGER", "REP", "AGENT"]}
          resource="Clients"
        />
      );
    }
    throw err;
  }
}
