import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getAnalyticsForActor } from "@/features/analytics/server/analytics-service";
import { AnalyticsDashboard } from "@/features/analytics/components/analytics-dashboard";

export const dynamic = "force-dynamic";

export default async function ReportsPage() {
  const session = await auth();
  if (!session?.user) {
    redirect("/signin?callbackUrl=/reports");
  }

  const viewerTimezone = session.user.timezone ?? "Asia/Kolkata";
  const data = await getAnalyticsForActor(session, { timezone: viewerTimezone });

  return (
    <AnalyticsDashboard initialData={data} viewerTimezone={viewerTimezone} />
  );
}
