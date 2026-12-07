import { PrismaAdapter } from "@auth/prisma-adapter";
import { UserStatus, type PrismaClient, type User } from "@prisma/client";
import type { Adapter, AdapterUser } from "next-auth/adapters";

function toAdapterUser(user: User): AdapterUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    image: user.avatarUrl,
    emailVerified: user.emailVerified,
  };
}

/**
 * Wraps @auth/prisma-adapter so Auth.js's `image` field maps cleanly onto
 * DemandFlow Connect's `User.avatarUrl` column and never throws
 * `PrismaClientValidationError: Unknown argument 'image'`.
 */
export function createDemandFlowAdapter(prisma: PrismaClient): Adapter {
  const base = PrismaAdapter(prisma);

  return {
    ...base,

    async createUser(data) {
      const { image, email, name, emailVerified } = data;
      const created = await prisma.user.create({
        data: {
          email: email.trim().toLowerCase(),
          name: name ?? null,
          avatarUrl: image ?? null,
          emailVerified: emailVerified ?? null,
        },
      });
      return toAdapterUser(created);
    },

    async getUser(id) {
      const user = await prisma.user.findUnique({ where: { id } });
      return user ? toAdapterUser(user) : null;
    },

    async getUserByEmail(email) {
      const user = await prisma.user.findUnique({
        where: { email: email.trim().toLowerCase() },
      });
      return user ? toAdapterUser(user) : null;
    },

    async getUserByAccount(providerAccountId) {
      const account = await prisma.account.findUnique({
        where: {
          provider_providerAccountId: {
            provider: providerAccountId.provider,
            providerAccountId: providerAccountId.providerAccountId,
          },
        },
        include: { user: true },
      });
      return account?.user ? toAdapterUser(account.user) : null;
    },

    async updateUser(data) {
      const { id, image, email, name, emailVerified } = data;
      const updated = await prisma.user.update({
        where: { id },
        data: {
          ...(email !== undefined ? { email: email.trim().toLowerCase() } : {}),
          ...(name !== undefined ? { name } : {}),
          ...(image !== undefined ? { avatarUrl: image } : {}),
          ...(emailVerified !== undefined ? { emailVerified } : {}),
        },
      });
      return toAdapterUser(updated);
    },
  };
}

export type SignInEligibilityPrisma = {
  user: {
    findUnique: (args: { where: { email: string } }) => Promise<{
      id: string;
      orgId: string | null;
      email: string;
      name: string | null;
      avatarUrl: string | null;
      status: UserStatus;
    } | null>;
    update: (args: {
      where: { id: string };
      data: { name?: string | null; avatarUrl?: string | null };
    }) => Promise<unknown>;
  };
};

/**
 * Enforces invite-only workspace access on OAuth/magic-link sign-in:
 * - Unknown emails receive a friendly `/signin?error=NotInvited` redirect
 *   instead of crashing or creating an unintended workspace.
 * - Disabled accounts receive `/signin?error=AccountDisabled`.
 * - Existing ACTIVE or INVITED users are allowed in and have blank avatar/name hydrated.
 */
export async function checkOAuthSignInEligibility(
  prisma: SignInEligibilityPrisma,
  params: {
    email?: string | null;
    name?: string | null;
    image?: string | null;
  },
): Promise<true | string> {
  const normalizedEmail = params.email?.trim().toLowerCase();
  if (!normalizedEmail) {
    return "/signin?error=AccessDenied";
  }

  const existing = await prisma.user.findUnique({
    where: { email: normalizedEmail },
  });

  if (!existing || !existing.orgId) {
    return "/signin?error=NotInvited";
  }

  if (existing.status === UserStatus.DISABLED) {
    return "/signin?error=AccountDisabled";
  }

  const patch: { name?: string | null; avatarUrl?: string | null } = {};
  if (!existing.name && params.name) {
    patch.name = params.name;
  }
  if (!existing.avatarUrl && params.image) {
    patch.avatarUrl = params.image;
  }
  if (Object.keys(patch).length > 0) {
    await prisma.user.update({
      where: { id: existing.id },
      data: patch,
    });
  }

  return true;
}
