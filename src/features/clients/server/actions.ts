"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { formatActionError } from "@/features/team/server/team-service";
import {
  archiveOrgClient,
  createClientContact,
  createOrgClient,
  deleteClientContact,
  restoreOrgClient,
  updateOrgClient,
} from "@/features/clients/server/client-service";
import type {
  CreateClientInput,
  CreateContactInput,
  UpdateClientInput,
} from "@/features/clients/lib/schemas";

export async function createClientAction(input: CreateClientInput) {
  try {
    const session = await auth();
    const client = await createOrgClient(session, input);
    revalidatePath("/clients");
    return { ok: true as const, clientId: client.id, code: client.code };
  } catch (err) {
    return { ok: false as const, error: formatActionError(err).error };
  }
}

export async function updateClientAction(input: UpdateClientInput) {
  try {
    const session = await auth();
    const client = await updateOrgClient(session, input);
    revalidatePath("/clients");
    revalidatePath(`/clients/${client.id}`);
    return { ok: true as const, clientId: client.id };
  } catch (err) {
    return { ok: false as const, error: formatActionError(err).error };
  }
}

export async function archiveClientAction(clientId: string) {
  try {
    const session = await auth();
    await archiveOrgClient(session, clientId);
    revalidatePath("/clients");
    revalidatePath(`/clients/${clientId}`);
    revalidatePath("/campaigns");
    return { ok: true as const };
  } catch (err) {
    return { ok: false as const, error: formatActionError(err).error };
  }
}

export async function restoreClientAction(clientId: string) {
  try {
    const session = await auth();
    await restoreOrgClient(session, clientId);
    revalidatePath("/clients");
    revalidatePath(`/clients/${clientId}`);
    return { ok: true as const };
  } catch (err) {
    return { ok: false as const, error: formatActionError(err).error };
  }
}

export async function createContactAction(input: CreateContactInput) {
  try {
    const session = await auth();
    const contact = await createClientContact(session, input);
    revalidatePath(`/clients/${input.clientId}`);
    return { ok: true as const, contact };
  } catch (err) {
    return { ok: false as const, error: formatActionError(err).error };
  }
}

export async function deleteContactAction(contactId: string, clientId: string) {
  try {
    const session = await auth();
    await deleteClientContact(session, contactId);
    revalidatePath(`/clients/${clientId}`);
    return { ok: true as const };
  } catch (err) {
    return { ok: false as const, error: formatActionError(err).error };
  }
}
