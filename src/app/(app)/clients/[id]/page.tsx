import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { getClientDetail } from "@/features/clients/server/client-service";
import { ClientDetailView } from "@/features/clients/components/client-detail-view";

export const dynamic = "force-dynamic";

export default async function ClientDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/signin?callbackUrl=/clients");

  const { id } = await params;
  const data = await getClientDetail(session, id);
  if (!data) notFound();

  return (
    <ClientDetailView
      client={data.client}
      canEdit={data.canEdit}
      isAdmin={data.actor.role === "ADMIN"}
      managers={data.managers}
      reps={data.reps}
      auditLogs={data.auditLogs}
    />
  );
}
