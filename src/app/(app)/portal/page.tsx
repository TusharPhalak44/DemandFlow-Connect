import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { AuthError } from "@/features/auth/server/permissions";
import { AccessDenied } from "@/features/auth/components/access-denied";
import {
  getClientPortalData,
  PORTAL_VIEW_ROLES,
  PortalAccessError,
} from "@/features/portal/server/portal-service";
import { ClientPortalView } from "@/features/portal/components/client-portal-view";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";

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
    if (err instanceof PortalAccessError && err.status === 404) {
      return (
        <div className="mx-auto max-w-[1000px] px-4 py-10 lg:px-8">
          <Card>
            <CardContent className="p-8">
              <EmptyState
                variant="calendar"
                title="No client workspaces yet"
                description="Create your first client workspace to preview its read-only Client Portal, campaigns, approved MoMs, and analytics."
                action={
                  <Button asChild size="sm">
                    <Link href="/clients">Create first client</Link>
                  </Button>
                }
              />
            </CardContent>
          </Card>
        </div>
      );
    }
    throw err;
  }
}
