import { PublicBookingExperience } from "@/features/public-booking/components/public-booking-experience";

export default async function PublicBookingPage({
  params,
}: {
  params: Promise<{ username: string; meetingType: string }>;
}) {
  const { username, meetingType } = await params;
  return <PublicBookingExperience username={username} meetingType={meetingType} />;
}
