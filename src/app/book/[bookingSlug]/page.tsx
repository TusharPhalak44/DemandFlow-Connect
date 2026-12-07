import { notFound } from "next/navigation";
import { resolveBookingSlug } from "@/features/campaigns/server/campaign-service";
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

  return <AgentSlotPicker bookingSlug={resolution.campaign.bookingSlug} />;
}
