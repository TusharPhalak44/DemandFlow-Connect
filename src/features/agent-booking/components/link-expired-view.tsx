import Link from "next/link";
import { ArrowLeft, ClockAlert } from "lucide-react";
import { BrandMark } from "@/components/shell/brand-mark";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageTransition } from "@/components/motion/primitives";

export function LinkExpiredView({
  bookingSlug,
  campaignCode,
  campaignName,
  reason,
}: {
  bookingSlug: string;
  campaignCode: string;
  campaignName: string;
  reason: "rotated" | "expired" | "archived";
}) {
  const headline =
    reason === "rotated"
      ? "This campaign booking link has been rotated"
      : reason === "archived"
        ? "This campaign has been archived"
        : "This campaign booking link has expired";

  const copy =
    reason === "rotated"
      ? "A Campaign Manager rotated the private URL for security. Request the new booking link from your Campaign Manager or open the active desk from Campaigns."
      : reason === "archived"
        ? "This campaign is archived and no longer accepting new appointments. Existing confirmed meetings remain intact."
        : "The expiry date for this private booking URL has passed. Ask your Campaign Manager to extend or rotate the link.";

  return (
    <div className="hero-glow flex min-h-screen flex-col bg-canvas text-fg-primary">
      <header className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="inline-flex items-center gap-2.5 text-sm font-semibold text-fg-primary">
          <BrandMark size={26} />
          <span>DemandFlow Meet</span>
        </Link>
      </header>

      <main className="mx-auto flex w-full max-w-lg flex-1 items-center px-4 py-12">
        <PageTransition className="w-full">
          <Card className="p-7 text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-pill border border-warning-border bg-warning-soft text-warning">
              <ClockAlert className="h-5 w-5" strokeWidth={1.75} />
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2">
              <Badge variant="warning">Link expired</Badge>
              <Badge variant="code">{campaignCode}</Badge>
            </div>

            <h1 className="mt-3 text-lg font-semibold tracking-[-0.02em] text-fg-primary">
              {headline}
            </h1>
            <p className="mt-1 text-xs font-medium text-fg-secondary">{campaignName}</p>
            <p className="mt-3 text-xs leading-relaxed text-fg-tertiary">{copy}</p>

            <div className="mt-4 rounded-control border border-border-subtle bg-muted/50 px-3 py-2 font-mono text-[11px] text-fg-tertiary">
              /book/{bookingSlug}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
              <Button asChild size="sm" className="gap-1.5">
                <Link href="/campaigns">
                  <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
                  View active campaigns
                </Link>
              </Button>
              <Button asChild size="sm" variant="secondary">
                <Link href="/">Back to Dashboard</Link>
              </Button>
            </div>
          </Card>
        </PageTransition>
      </main>
    </div>
  );
}
