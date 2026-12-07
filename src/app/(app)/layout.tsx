import { auth } from "@/auth";
import { AppShell, type ShellUser } from "@/components/shell/app-shell";
import type { CampaignColorId } from "@/lib/tokens";

export default async function AppGroupLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();

  const shellUser: ShellUser | null = session?.user
    ? {
        name: session.user.name ?? session.user.email,
        email: session.user.email,
        role: session.user.role,
        avatarColor: ((Math.abs((session.user.avatarColor ?? 1) - 1) % 12) + 1) as CampaignColorId,
      }
    : null;

  return <AppShell user={shellUser}>{children}</AppShell>;
}
