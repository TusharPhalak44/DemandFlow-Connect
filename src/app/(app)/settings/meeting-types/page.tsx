import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { AuthError } from "@/features/auth/server/permissions";
import { AccessDenied } from "@/features/auth/components/access-denied";
import { listMeetingTypesForRep } from "@/features/meeting-types/server/meeting-type-service";
import { MeetingTypesManager } from "@/features/meeting-types/components/meeting-types-manager";

export const dynamic = "force-dynamic";

export default async function MeetingTypesSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ userId?: string }>;
}) {
  const session = await auth();
  if (!session?.user) {
    redirect("/signin?callbackUrl=/settings/meeting-types");
  }

  const sp = await searchParams;
  try {
    const data = await listMeetingTypesForRep(session, sp.userId);
    return <MeetingTypesManager initialData={data} />;
  } catch (err) {
    if (err instanceof AuthError && err.status === 403) {
      return (
        <AccessDenied
          role={session.user.role}
          requiredRoles={["ADMIN", "CAMPAIGN_MANAGER", "REP"]}
          resource="Meeting Types & Public Booking Settings"
        />
      );
    }
    throw err;
  }
}
