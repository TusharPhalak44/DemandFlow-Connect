"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import {
  changeOrgUserRole,
  formatActionError,
  inviteOrgUser,
  removeOrgUser,
} from "@/features/team/server/team-service";
import type {
  InviteUserInput,
  RemoveUserInput,
  UpdateUserRoleInput,
} from "@/features/team/lib/schemas";
import type { TeamUserRecord } from "@/features/team/lib/types";

export async function inviteUserAction(
  input: InviteUserInput,
): Promise<{ ok: true; user: TeamUserRecord } | { ok: false; error: string }> {
  try {
    const session = await auth();
    const user = await inviteOrgUser(session, input);
    revalidatePath("/settings");
    return { ok: true, user };
  } catch (err) {
    return { ok: false, error: formatActionError(err).error };
  }
}

export async function updateUserRoleAction(
  input: UpdateUserRoleInput,
): Promise<{ ok: true; user: TeamUserRecord } | { ok: false; error: string }> {
  try {
    const session = await auth();
    const user = await changeOrgUserRole(session, input);
    revalidatePath("/settings");
    return { ok: true, user };
  } catch (err) {
    return { ok: false, error: formatActionError(err).error };
  }
}

export async function removeUserAction(
  input: RemoveUserInput,
): Promise<{ ok: true; removedId: string } | { ok: false; error: string }> {
  try {
    const session = await auth();
    const res = await removeOrgUser(session, input);
    revalidatePath("/settings");
    return { ok: true, removedId: res.removedId };
  } catch (err) {
    return { ok: false, error: formatActionError(err).error };
  }
}
