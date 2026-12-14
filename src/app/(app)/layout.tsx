import { auth } from "@/auth";
import { getPrisma } from "@/lib/db";
import { AppShell, type ShellStats, type ShellUser } from "@/components/shell/app-shell";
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

  let shellStats: ShellStats = {
    orgName: "TaRaj Global",
    clientCount: 0,
    campaignCount: 0,
    liveMeetingsCount: 0,
    pendingFollowUpsCount: 0,
    publicBookingHref: "/settings/meeting-types",
    agentBookingHref: "/agent",
  };

  if (session?.user?.orgId) {
    const prisma = getPrisma();
    const orgId = session.user.orgId;
    const [
      org,
      clientCount,
      campaignCount,
      liveMeetingsCount,
      pendingFollowUpsCount,
      dbUser,
      firstCampaign,
    ] = await Promise.all([
        prisma.organization.findUnique({
          where: { id: orgId },
          select: { name: true },
        }),
        prisma.client.count({
          where: { orgId, archivedAt: null },
        }),
        prisma.campaign.count({
          where: { orgId, archivedAt: null, status: "LIVE" },
        }),
        prisma.booking.count({
          where: { orgId, status: "IN_PROGRESS" },
        }),
        prisma.bookingActionItem.count({
          where: { orgId, completed: false },
        }),
        prisma.user.findUnique({
          where: { id: session.user.id },
          select: { username: true },
        }),
        prisma.campaign.findFirst({
          where: { orgId, archivedAt: null, status: "LIVE" },
          orderBy: { createdAt: "desc" },
          select: { bookingSlug: true },
        }),
      ]);

    shellStats = {
      orgName: org?.name ?? "TaRaj Global",
      clientCount,
      campaignCount,
      liveMeetingsCount,
      pendingFollowUpsCount,
      publicBookingHref: dbUser?.username
        ? `/meet/${dbUser.username}`
        : "/settings/meeting-types",
      agentBookingHref: firstCampaign?.bookingSlug
        ? `/book/${firstCampaign.bookingSlug}`
        : "/agent",
    };
  }

  return (
    <AppShell user={shellUser} stats={shellStats}>
      {children}
    </AppShell>
  );
}
