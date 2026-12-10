import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { AuthError } from "@/features/auth/server/permissions";
import { AccessDenied } from "@/features/auth/components/access-denied";
import { listMeetingTypesForRep } from "@/features/meeting-types/server/meeting-type-service";
import { MeetingTypesManager } from "@/features/meeting-types/components/meeting-types-manager";
import { listOrgCalendarConnections } from "@/features/calendar/server/calendar-service";
import { isGoogleCalendarOAuthConfigured } from "@/features/calendar/server/google-client";
import { CalendarIntegrationsCard } from "@/features/calendar/components/calendar-integrations-card";

export const dynamic = "force-dynamic";

export default async function MeetingTypesSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ userId?: string; calendar?: string; calendarError?: string }>;
}) {
  const session = await auth();
  if (!session?.user) {
    redirect("/signin?callbackUrl=/settings/meeting-types");
  }

  const sp = await searchParams;
  const calendarNotice =
    sp.calendar === "connected"
      ? {
          tone: "success" as const,
          message:
            "Your Google Calendar is connected. Live free/busy blocks will now be applied to your booking links.",
        }
      : sp.calendarError
        ? {
            tone: "danger" as const,
            message: `Google Calendar connection did not complete (${sp.calendarError}).`,
          }
        : null;

  try {
    const [data, calData] = await Promise.all([
      listMeetingTypesForRep(session, sp.userId),
      listOrgCalendarConnections(session),
    ]);
    const ownConnections = calData.connections.filter(
      (c) => c.userId === session.user.id,
    );

    return (
      <div className="space-y-6 pb-12">
        <MeetingTypesManager initialData={data} />
        <div className="mx-auto max-w-[1440px] px-4 lg:px-8">
          <CalendarIntegrationsCard
            currentUserId={session.user.id}
            oauthConfigured={isGoogleCalendarOAuthConfigured()}
            connections={ownConnections}
            calendarNotice={calendarNotice}
          />
        </div>
      </div>
    );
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
