import type { DefaultSession } from "next-auth";
import type { AppRole } from "@/features/auth/lib/roles";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      orgId: string;
      role: AppRole;
      email: string;
      name?: string | null;
      timezone?: string;
      avatarColor?: number;
    } & DefaultSession["user"];
  }

  interface User {
    orgId?: string | null;
    role?: AppRole;
    timezone?: string;
    avatarColor?: number;
  }
}
