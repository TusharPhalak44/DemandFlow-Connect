import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { AuthError } from "@/features/auth/server/permissions";
import { AccessDenied } from "@/features/auth/components/access-denied";
import {
  getSalesPipelineData,
  SALES_PORTAL_ROLES,
} from "@/features/sales/server/sales-service";
import { SalesPipelineBoard } from "@/features/sales/components/sales-pipeline-board";

export const dynamic = "force-dynamic";

export default async function SalesPortalPage() {
  const session = await auth();
  if (!session?.user) {
    redirect("/signin?callbackUrl=/sales");
  }

  try {
    const data = await getSalesPipelineData(session);
    return (
      <SalesPipelineBoard
        initialDeals={data.deals}
        contacts={data.contacts}
        clients={data.clients}
        owners={data.owners}
        recentBookings={data.recentBookings}
        viewerTimezone={session.user.timezone ?? "Asia/Kolkata"}
        currentUserId={data.actor.id}
      />
    );
  } catch (err) {
    if (err instanceof AuthError && err.status === 403) {
      return (
        <AccessDenied
          role={session.user.role}
          requiredRoles={SALES_PORTAL_ROLES}
          resource="Sales Portal & Pipeline"
        />
      );
    }
    throw err;
  }
}
