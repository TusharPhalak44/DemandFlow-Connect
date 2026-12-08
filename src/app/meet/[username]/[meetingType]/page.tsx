import type { Metadata } from "next";
import Link from "next/link";
import { BrandWordmark } from "@/components/shell/brand-mark";
import { Button } from "@/components/ui/button";
import { getPublicMeetingTypeBookingData } from "@/features/public-booking/server/public-booking-service";
import { PublicBookingExperience } from "@/features/public-booking/components/public-booking-experience";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ username: string; meetingType: string }>;
}): Promise<Metadata> {
  const { username, meetingType } = await params;
  const data = await getPublicMeetingTypeBookingData({
    username,
    slug: meetingType,
  });

  if (!data) {
    return {
      title: "Meeting Not Found · DemandFlow Connect",
      robots: { index: false, follow: false },
    };
  }

  const title = `Book ${data.meetingType.name} with ${data.host.name} · DemandFlow Connect`;
  const description =
    data.meetingType.description ||
    `Schedule a ${data.meetingType.durationMin}-minute meeting with ${data.host.name} (${data.host.orgName}). One Platform. Every Meeting. Every Opportunity.`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
    ...(data.host.publicNoIndex
      ? { robots: { index: false, follow: false } }
      : {}),
  };
}

export default async function PublicBookingPage({
  params,
  searchParams,
}: {
  params: Promise<{ username: string; meetingType: string }>;
  searchParams: Promise<{ embed?: string; theme?: string }>;
}) {
  const { username, meetingType } = await params;
  const sp = await searchParams;
  const data = await getPublicMeetingTypeBookingData({
    username,
    slug: meetingType,
  });

  if (!data) {
    return (
      <div className="hero-glow flex min-h-screen flex-col bg-canvas text-fg-primary">
        <header className="mx-auto flex h-14 w-full max-w-4xl items-center justify-between px-4 sm:px-6">
          <BrandWordmark iconSize={24} />
        </header>
        <main className="mx-auto flex w-full max-w-md flex-1 items-center px-4 py-12">
          <div className="surface-glass w-full rounded-card border border-border-default p-6 text-center">
            <h1 className="text-lg font-semibold text-fg-primary">
              Meeting type unavailable
            </h1>
            <p className="mt-2 text-xs text-fg-secondary">
              This scheduling link is either inactive or does not exist.
            </p>
            <div className="mt-5">
              <Button asChild size="sm" variant="secondary">
                <Link href={`/meet/${username}`}>View available meeting types</Link>
              </Button>
            </div>
          </div>
        </main>
        <footer className="py-5 text-center text-[11px] text-fg-tertiary">
          DemandFlow Connect · One Platform. Every Meeting. Every Opportunity.
        </footer>
      </div>
    );
  }

  const embed = sp.embed === "true" || sp.embed === "1";
  const forcedTheme =
    sp.theme === "dark" || sp.theme === "light" ? sp.theme : undefined;

  return (
    <PublicBookingExperience
      initialData={data}
      embed={embed}
      forcedTheme={forcedTheme}
    />
  );
}
