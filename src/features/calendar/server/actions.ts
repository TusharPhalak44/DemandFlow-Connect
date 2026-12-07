"use server";

import { revalidatePath } from "next/cache";
import { addDays } from "date-fns";
import { auth } from "@/auth";
import { requireRole } from "@/features/auth/server/permissions";
import { formatActionError } from "@/features/team/server/team-service";
import {
  disconnectOwnGoogleCalendar,
  refreshConnectionBusyBlocks,
} from "@/features/calendar/server/calendar-service";
import { getPrisma } from "@/lib/db";
import { CalendarProvider } from "@prisma/client";

export async function disconnectGoogleCalendarAction() {
  try {
    const session = await auth();
    await disconnectOwnGoogleCalendar(session);
    revalidatePath("/settings");
    return { ok: true as const };
  } catch (err) {
    return { ok: false as const, error: formatActionError(err).error };
  }
}

export async function syncOwnGoogleCalendarAction() {
  try {
    const session = await auth();
    const actor = requireRole(session, ["ADMIN", "CAMPAIGN_MANAGER", "REP"]);
    const prisma = getPrisma();
    const conn = await prisma.calendarConnection.findUnique({
      where: {
        orgId_userId_provider: {
          orgId: actor.orgId,
          userId: actor.id,
          provider: CalendarProvider.GOOGLE,
        },
      },
    });
    if (!conn) {
      return { ok: false as const, error: "No Google Calendar connected yet." };
    }
    const now = new Date();
    const res = await refreshConnectionBusyBlocks(conn.id, now, addDays(now, 21));
    revalidatePath("/settings");
    if (res.revoked) {
      return {
        ok: false as const,
        error: "Google Calendar access was revoked. Please click Reconnect Google Calendar.",
      };
    }
    return { ok: true as const, count: res.count };
  } catch (err) {
    return { ok: false as const, error: formatActionError(err).error };
  }
}
