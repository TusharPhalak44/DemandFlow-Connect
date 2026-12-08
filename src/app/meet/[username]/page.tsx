import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Clock, Globe, MapPin, Phone, Video } from "lucide-react";
import { BrandWordmark } from "@/components/shell/brand-mark";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageTransition } from "@/components/motion/primitives";
import { getPublicRepProfile } from "@/features/public-booking/server/public-booking-service";
import type { CampaignColorId } from "@/lib/tokens";

export const dynamic = "force-dynamic";

const LOCATION_LABEL = {
  GOOGLE_MEET: { label: "Google Meet", icon: Video },
  PHONE: { label: "Phone call", icon: Phone },
  IN_PERSON: { label: "In-person", icon: MapPin },
} as const;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ username: string }>;
}): Promise<Metadata> {
  const { username } = await params;
  const profile = await getPublicRepProfile(username);

  if (!profile) {
    return {
      title: "Profile Not Found · DemandFlow Connect",
      robots: { index: false, follow: false },
    };
  }

  return {
    title: `Book a meeting with ${profile.host.name} · DemandFlow Connect`,
    description:
      profile.host.publicBio ||
      `Schedule time with ${profile.host.name} (${profile.host.orgName}). One Platform. Every Meeting. Every Opportunity.`,
    ...(profile.host.publicNoIndex
      ? { robots: { index: false, follow: false } }
      : {}),
  };
}

export default async function RepPublicProfilePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  const profile = await getPublicRepProfile(username);

  if (!profile) {
    return (
      <div className="hero-glow flex min-h-screen flex-col bg-canvas text-fg-primary">
        <header className="mx-auto flex h-14 w-full max-w-4xl items-center justify-between px-4 sm:px-6">
          <BrandWordmark iconSize={24} />
        </header>
        <main className="mx-auto flex w-full max-w-md flex-1 items-center px-4 py-12">
          <div className="surface-glass w-full rounded-card border border-border-default p-6 text-center">
            <h1 className="text-lg font-semibold text-fg-primary">Booking page not found</h1>
            <p className="mt-2 text-xs text-fg-secondary">
              No active DemandFlow Connect profile exists for <span className="font-mono">/meet/{username}</span>.
            </p>
            <div className="mt-5">
              <Button asChild size="sm" variant="secondary">
                <Link href="/signin">Sign in to DemandFlow Connect</Link>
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

  const { host, meetingTypes } = profile;

  return (
    <div className="hero-glow flex min-h-screen flex-col bg-canvas text-fg-primary">
      <header className="mx-auto flex h-14 w-full max-w-4xl items-center justify-between px-4 sm:px-6">
        <BrandWordmark iconSize={24} />
        <Badge variant="code" className="text-[11px]">
          {host.orgName}
        </Badge>
      </header>

      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 py-8 sm:px-6">
        <PageTransition className="space-y-8">
          {/* Host Profile Card */}
          <div className="surface-glass rounded-card border border-border-default p-6 sm:p-8">
            <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
              <Avatar
                name={host.name}
                colorId={((host.avatarColor % 12) || 1) as CampaignColorId}
                size="lg"
                online
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl font-semibold tracking-[-0.025em] text-fg-primary">
                    {host.name}
                  </h1>
                  <Badge variant="accent">{host.orgName}</Badge>
                </div>
                {host.title && (
                  <p className="mt-0.5 text-sm text-fg-secondary">{host.title}</p>
                )}
                {host.publicBio && (
                  <p className="mt-2 max-w-2xl text-xs leading-relaxed text-fg-secondary">
                    {host.publicBio}
                  </p>
                )}
                <div className="mt-3 flex items-center gap-1.5 text-xs text-fg-tertiary">
                  <Globe className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>Host timezone: {host.timezone}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Active Meeting Types */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold tracking-[-0.01em] text-fg-primary">
                Select a meeting type
              </h2>
              <span className="text-xs text-fg-tertiary">
                {meetingTypes.length} active option{meetingTypes.length === 1 ? "" : "s"}
              </span>
            </div>

            {meetingTypes.length === 0 ? (
              <div className="rounded-card border border-dashed border-border-default bg-surface/60 p-8 text-center text-xs text-fg-tertiary">
                {host.name} does not have any active public meeting types right now.
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {meetingTypes.map((mt) => {
                  const loc = LOCATION_LABEL[mt.locationType];
                  const LocIcon = loc.icon;
                  return (
                    <Link
                      key={mt.id}
                      href={`/meet/${host.username}/${mt.slug}`}
                      data-campaign={mt.colorId}
                      className="camp-border-l group flex flex-col justify-between gap-4 rounded-card border border-border-subtle bg-surface/85 p-5 transition-all hover:border-border-strong hover:bg-subtle/60"
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-base font-semibold text-fg-primary group-hover:text-accent">
                            {mt.name}
                          </h3>
                          <ArrowRight
                            className="mt-0.5 h-4 w-4 shrink-0 text-fg-tertiary transition-transform group-hover:translate-x-0.5 group-hover:text-accent"
                            strokeWidth={1.75}
                          />
                        </div>
                        {mt.description && (
                          <p className="text-xs leading-relaxed text-fg-secondary">
                            {mt.description}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-xs text-fg-tertiary">
                        <span className="inline-flex items-center gap-1 rounded-pill border border-border-subtle bg-canvas/60 px-2.5 py-0.5 font-medium text-fg-primary tabular-nums">
                          <Clock className="h-3 w-3 text-accent" strokeWidth={1.5} />
                          {mt.durationMin} min
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-pill border border-border-subtle bg-canvas/60 px-2.5 py-0.5">
                          <LocIcon className="h-3 w-3 text-accent" strokeWidth={1.5} />
                          {loc.label}
                        </span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </PageTransition>
      </main>

      <footer className="py-6 text-center text-[11px] text-fg-tertiary">
        DemandFlow Connect · One Platform. Every Meeting. Every Opportunity.
      </footer>
    </div>
  );
}
