import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { AuthError } from "@/features/auth/server/permissions";
import { AccessDenied } from "@/features/auth/components/access-denied";
import {
  getContactTimelineForActor,
  SALES_PORTAL_ROLES,
  SalesServiceError,
} from "@/features/sales/server/sales-service";
import { ContactTimelineView } from "@/features/sales/components/contact-timeline-view";

export const dynamic = "force-dynamic";

export default async function SalesContactTimelinePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await auth();
  if (!session?.user) {
    redirect("/signin?callbackUrl=/sales");
  }

  const { id } = await params;

  try {
    const data = await getContactTimelineForActor(session, id);
    return (
      <ContactTimelineView
        contact={data.contact}
        companyContacts={data.companyContacts}
        deals={data.deals}
        owners={data.owners}
        timeline={data.timeline}
        viewerTimezone={session.user.timezone ?? "Asia/Kolkata"}
      />
    );
  } catch (err) {
    if (err instanceof AuthError && err.status === 403) {
      return (
        <AccessDenied
          role={session.user.role}
          requiredRoles={SALES_PORTAL_ROLES}
          resource="Contact Timeline"
        />
      );
    }
    if (err instanceof SalesServiceError && err.status === 404) {
      notFound();
    }
    throw err;
  }
}
