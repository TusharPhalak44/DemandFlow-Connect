import NextAuth, { type NextAuthConfig } from "next-auth";
import Google from "next-auth/providers/google";
import Resend from "next-auth/providers/resend";
import Credentials from "next-auth/providers/credentials";
import { Role, UserStatus } from "@prisma/client";
import { authConfig } from "@/auth.config";
import { getPrisma } from "@/lib/db";
import { isDevLoginEnabled } from "@/features/auth/lib/dev-login";
import {
  checkOAuthSignInEligibility,
  createDemandFlowAdapter,
} from "@/features/auth/server/adapter";
import type { AppRole } from "@/features/auth/lib/roles";

export { isDevLoginEnabled };

function slugifyOrgName(input: string): string {
  const base = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${base || "workspace"}-${suffix}`;
}

async function ensureUserHasOrganization(userId: string, email: string, name?: string | null) {
  const prisma = getPrisma();
  const existing = await prisma.user.findUnique({ where: { id: userId } });
  if (!existing) return null;

  if (existing.orgId) {
    if (existing.status === UserStatus.INVITED) {
      await prisma.user.update({
        where: { id: existing.id },
        data: {
          status: UserStatus.ACTIVE,
          emailVerified: existing.emailVerified ?? new Date(),
        },
      });
      await prisma.auditLog.create({
        data: {
          orgId: existing.orgId,
          actorId: existing.id,
          action: "user.activated",
          entity: "User",
          entityId: existing.id,
          details: { email: existing.email, role: existing.role },
        },
      });
    }
    return existing;
  }

  const domainPart = email.split("@")[1]?.split(".")[0] ?? "Workspace";
  const orgName = name ? `${name.split(" ")[0]}'s Workspace` : `${domainPart} Workspace`;

  const org = await prisma.organization.create({
    data: {
      name: orgName,
      slug: slugifyOrgName(domainPart),
      defaultTimezone: "Asia/Kolkata",
    },
  });

  const updated = await prisma.user.update({
    where: { id: existing.id },
    data: {
      orgId: org.id,
      role: Role.ADMIN,
      status: UserStatus.ACTIVE,
    },
  });

  await prisma.auditLog.create({
    data: {
      orgId: org.id,
      actorId: updated.id,
      action: "organization.bootstrapped",
      entity: "Organization",
      entityId: org.id,
      details: { ownerEmail: email },
    },
  });

  return updated;
}

const providers: NextAuthConfig["providers"] = [];

if (process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET) {
  providers.push(
    Google({
      clientId: process.env.AUTH_GOOGLE_ID,
      clientSecret: process.env.AUTH_GOOGLE_SECRET,
      allowDangerousEmailAccountLinking: true,
    }),
  );
}

if (process.env.RESEND_API_KEY) {
  providers.push(
    Resend({
      apiKey: process.env.RESEND_API_KEY,
      from: process.env.EMAIL_FROM ?? "DemandFlow Connect <noreply@tarajglobal.io>",
    }),
  );
}

if (isDevLoginEnabled()) {
  providers.push(
    Credentials({
      id: "dev-role",
      name: "Dev Seeded Role Sign-In",
      credentials: {
        email: { label: "Email", type: "email" },
      },
      async authorize(credentials) {
        if (!isDevLoginEnabled()) return null;

        const rawEmail = typeof credentials?.email === "string" ? credentials.email : "";
        const email = rawEmail.trim().toLowerCase();
        if (!email) return null;

        // Always hits real PostgreSQL via Prisma — fails loudly if DATABASE_URL is missing.
        const prisma = getPrisma();
        let user = await prisma.user.findUnique({ where: { email } });
        if (!user) {
          user = await prisma.user.create({
            data: {
              email,
              name: email.split("@")[0] ?? "User",
              role: Role.ADMIN,
              status: UserStatus.ACTIVE,
            },
          });
        }

        const bootstrapped = await ensureUserHasOrganization(user.id, user.email, user.name);
        if (!bootstrapped || !bootstrapped.orgId) return null;

        return {
          id: bootstrapped.id,
          orgId: bootstrapped.orgId,
          email: bootstrapped.email,
          name: bootstrapped.name,
          role: bootstrapped.role as AppRole,
          timezone: bootstrapped.timezone,
          avatarColor: bootstrapped.avatarColor,
        };
      },
    }),
  );
}

export const { handlers, auth, signIn, signOut } = NextAuth(() => {
  const prisma = getPrisma();
  const config: NextAuthConfig = {
    ...authConfig,
    adapter: createDemandFlowAdapter(prisma),
    providers,
    callbacks: {
      ...authConfig.callbacks,
      async signIn({ user, account, profile }) {
        if (account?.provider === "dev-role") {
          return true;
        }
        try {
          const email =
            user?.email ??
            (typeof profile?.email === "string" ? profile.email : null);
          const name =
            user?.name ??
            (typeof profile?.name === "string" ? profile.name : null);
          const image =
            user?.image ??
            (typeof (profile as { picture?: unknown } | undefined)?.picture === "string"
              ? ((profile as { picture?: string }).picture ?? null)
              : null);

          return await checkOAuthSignInEligibility(prisma, {
            email,
            name,
            image,
          });
        } catch (err) {
          console.error("[auth] signIn callback error:", err);
          return "/signin?error=AccessDenied";
        }
      },
      async jwt({ token, user }) {
        if (user?.id && user.email) {
          try {
            const hydrated = await ensureUserHasOrganization(user.id, user.email, user.name);
            if (hydrated?.orgId) {
              token.userId = hydrated.id;
              token.orgId = hydrated.orgId;
              token.role = hydrated.role;
              token.timezone = hydrated.timezone;
              token.avatarColor = hydrated.avatarColor;
            }
          } catch (err) {
            console.error("[auth] jwt hydration error:", err);
          }
        }
        return token;
      },
    },
  };
  return config;
});
