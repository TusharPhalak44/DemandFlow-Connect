import type { NextAuthConfig } from "next-auth";
import { isAppRole } from "@/features/auth/lib/roles";

export function resolveAuthSecret(): string | undefined {
  if (process.env.AUTH_SECRET) return process.env.AUTH_SECRET;
  if (process.env.NODE_ENV === "development") {
    return "demandflow-connect-local-dev-only-secret-min-32-chars";
  }
  return undefined;
}

/**
 * Edge-safe Auth.js v5 base config (no Prisma or Node-only imports).
 * Shared between src/middleware.ts and src/auth.ts.
 */
export const authConfig: NextAuthConfig = {
  trustHost: true,
  secret: resolveAuthSecret(),
  session: { strategy: "jwt" },
  pages: {
    signIn: "/signin",
    error: "/signin",
  },
  providers: [],
  callbacks: {
    authorized({ auth, request }) {
      const pathname = request.nextUrl.pathname;
      const isPublic =
        pathname.startsWith("/signin") ||
        pathname.startsWith("/api/auth") ||
        pathname.startsWith("/meet/") ||
        pathname.startsWith("/room/") ||
        pathname.startsWith("/api/rooms/") ||
        pathname.startsWith("/booking/manage/") ||
        pathname.startsWith("/api/public/") ||
        pathname.startsWith("/api/cron/") ||
        pathname.startsWith("/api/webhooks/") ||
        pathname.startsWith("/design-system") ||
        pathname.startsWith("/_next") ||
        pathname === "/embed.js" ||
        pathname === "/icon.svg" ||
        pathname === "/favicon.ico";

      if (isPublic) return true;
      return Boolean(auth?.user);
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = String(token.userId ?? token.sub ?? "");
        session.user.orgId = String(token.orgId ?? "");
        session.user.role = isAppRole(token.role) ? token.role : "AGENT";
        session.user.timezone =
          typeof token.timezone === "string" ? token.timezone : "Asia/Kolkata";
        session.user.avatarColor =
          typeof token.avatarColor === "number" ? token.avatarColor : 1;
      }
      return session;
    },
  },
};
