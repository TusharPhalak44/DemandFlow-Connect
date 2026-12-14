import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { AuthError, SETTINGS_ALLOWED_ROLES, requireRole } from "@/features/auth/server/permissions";
import { AccessDenied } from "@/features/auth/components/access-denied";
import { listOrgTeam } from "@/features/team/server/team-service";
import { TeamManagement } from "@/features/team/components/team-management";
import { listOrgCalendarConnections } from "@/features/calendar/server/calendar-service";
import { isGoogleCalendarOAuthConfigured } from "@/features/calendar/server/google-client";
import { getOrgPrivacyAndAiUsage } from "@/features/ai-mom/server/notes-service";
import { getOrgNotificationSettings } from "@/features/notifications/server/notification-service";
import { getOrgIntegrationsStatus } from "@/features/integrations/server/status";

export const dynamic = "force-dynamic";

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ calendar?: string; calendarError?: string; tab?: string }>;
}) {
  const session = await auth();

  if (!session?.user) {
    redirect("/signin?callbackUrl=/settings");
  }

  const sp = await searchParams;
  const calendarNotice =
    sp.calendar === "connected"
      ? {
          tone: "success" as const,
          message:
            "Google Calendar connected successfully. Busy blocks will sync automatically.",
        }
      : sp.calendarError
        ? {
            tone: "danger" as const,
            message: `Google Calendar connection did not complete (${sp.calendarError}). Verify Google Calendar API is enabled and your callback URI is allowlisted.`,
          }
        : null;

  try {
    const actor = requireRole(session, SETTINGS_ALLOWED_ROLES);
    const [{ users, auditLogs }, calData, privacyUsage, notificationSettings] =
      await Promise.all([
        listOrgTeam(session),
        listOrgCalendarConnections(session),
        getOrgPrivacyAndAiUsage(session),
        getOrgNotificationSettings(session),
      ]);

    const connectedCalendarsCount = calData.connections.filter(
      (c) => c.status === "CONNECTED",
    ).length;
    const integrationsStatus = getOrgIntegrationsStatus({
      connectedCalendarsCount,
      slackWebhookConfigured: Boolean(notificationSettings.slackWebhookUrl),
    });

    return (
      <TeamManagement
        currentUserId={actor.id}
        initialUsers={users}
        initialAuditLogs={auditLogs}
        calendarConnections={calData.connections}
        googleOAuthConfigured={isGoogleCalendarOAuthConfigured()}
        calendarNotice={calendarNotice}
        integrationsStatus={integrationsStatus}
        privacyUsage={privacyUsage}
        notificationSettings={notificationSettings}
        initialTab={sp.tab}
      />
    );
  } catch (err) {
    if (err instanceof AuthError && err.status === 403) {
      return (
        <AccessDenied
          role={session.user.role}
          requiredRoles={SETTINGS_ALLOWED_ROLES}
          resource="Settings & Team Management"
        />
      );
    }
    if (err instanceof AuthError && err.status === 401) {
      redirect("/signin?callbackUrl=/settings");
    }
    throw err;
  }
}
