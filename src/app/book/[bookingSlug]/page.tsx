import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { AuthError } from "@/features/auth/server/permissions";
import { AccessDenied } from "@/features/auth/components/access-denied";
import { resolveBookingSlug } from "@/features/campaigns/server/campaign-service";
import { getLiveCampaignBookingDesk } from "@/features/scheduling/server/booking-service";
import { AgentSlotPicker } from "@/features/agent-booking/components/agent-slot-picker";
import { LinkExpiredView } from "@/features/agent-booking/components/link-expired-view";

export const dynamic = "force-dynamic";

export default async function AgentBookingPage({
  params,
}: {
  params: Promise<{ bookingSlug: string }>;
}) {
  const { bookingSlug } = await params;
  const resolution = await resolveBookingSlug(bookingSlug);

  if (resolution.status === "expired") {
    return (
      <LinkExpiredView
        bookingSlug={bookingSlug}
        campaignCode={resolution.campaignCode}
        campaignName={resolution.campaignName}
        reason={resolution.reason}
      />
    );
  }

  if (resolution.status === "not_found") {
    notFound();
  }

  const session = await auth();
  if (!session?.user) {
    redirect(`/signin?callbackUrl=${encodeURIComponent(`/book/${bookingSlug}`)}`);
  }

  try {
    const initialData = await getLiveCampaignBookingDesk(
      session,
      resolution.campaign.bookingSlug,
      session.user.timezone,
    );
    return <AgentSlotPicker initialData={initialData} />;
  } catch (err) {
    if (err instanceof AuthError && err.status === 403) {
      return (
        <AccessDenied
          role={session.user.role}
          requiredRoles={["ADMIN", "CAMPAIGN_MANAGER", "AGENT"]}
          resource={`Campaign ${resolution.campaign.code} Booking Desk`}
        />
      );
    }
    throw err;
  }
}
