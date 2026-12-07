import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { listOrgClients } from "@/features/clients/server/client-service";
import { ClientsTableView } from "@/features/clients/components/clients-table-view";

export const dynamic = "force-dynamic";

export default async function ClientsPage() {
  const session = await auth();
  if (!session?.user) redirect("/signin?callbackUrl=/clients");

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
}
