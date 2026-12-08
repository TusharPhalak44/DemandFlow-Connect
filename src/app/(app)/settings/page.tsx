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

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const session = await auth();

  if (!session?.user) {
    redirect("/signin?callbackUrl=/settings");
  }

  try {
    const actor = requireRole(session, SETTINGS_ALLOWED_ROLES);
    const [{ users, auditLogs }, calData, privacyUsage, notificationSettings] =
      await Promise.all([
        listOrgTeam(session),
        listOrgCalendarConnections(session),
        getOrgPrivacyAndAiUsage(session),
        getOrgNotificationSettings(session),
      ]);

    return (
      <TeamManagement
        currentUserId={actor.id}
        initialUsers={users}
        initialAuditLogs={auditLogs}
        calendarConnections={calData.connections}
        googleOAuthConfigured={isGoogleCalendarOAuthConfigured()}
        privacyUsage={privacyUsage}
        notificationSettings={notificationSettings}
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
