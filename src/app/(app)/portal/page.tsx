import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { AuthError } from "@/features/auth/server/permissions";
import { AccessDenied } from "@/features/auth/components/access-denied";
import {
  getClientPortalData,
  PORTAL_VIEW_ROLES,
} from "@/features/portal/server/portal-service";
import { ClientPortalView } from "@/features/portal/components/client-portal-view";

export const dynamic = "force-dynamic";

export default async function ClientPortalPage({
  searchParams,
}: {
  searchParams: Promise<{ clientId?: string }>;
}) {
  const session = await auth();
  if (!session?.user) {
    redirect("/signin?callbackUrl=/portal");
  }

  const sp = await searchParams;

  try {
    const data = await getClientPortalData(session, sp.clientId ?? null);
    return <ClientPortalView data={data} />;
  } catch (err) {
    if (err instanceof AuthError && err.status === 403) {
      return (
        <AccessDenied
          role={session.user.role}
          requiredRoles={PORTAL_VIEW_ROLES}
          resource="Client Portal"
        />
      );
    }
    throw err;
  }
}
