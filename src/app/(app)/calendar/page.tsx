import { redirect } from "next/navigation";
import { endOfWeek, startOfWeek, subDays, addDays } from "date-fns";
import { auth } from "@/auth";
import { getMasterCalendarData } from "@/features/calendar-view/server/calendar-bookings-service";
import { MasterCalendar } from "@/features/calendar-view/components/master-calendar";

export const dynamic = "force-dynamic";

export default async function CalendarPage() {
  const session = await auth();
  if (!session?.user) {
    redirect("/signin?callbackUrl=/calendar");
  }

  const now = new Date();
  const ws = startOfWeek(now, { weekStartsOn: 1 });
  const we = endOfWeek(now, { weekStartsOn: 1 });

  const initialData = await getMasterCalendarData({
    session,
    fromUtc: subDays(ws, 1),
    toUtc: addDays(we, 2),
  });

  return <MasterCalendar initialData={initialData} />;
}
