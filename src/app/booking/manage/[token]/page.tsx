import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { BrandWordmark } from "@/components/shell/brand-mark";
import { Button } from "@/components/ui/button";
import { getPublicBookingByToken } from "@/features/bookings/server/lifecycle-service";
import { PublicManageBookingView } from "@/features/bookings/components/public-manage-booking";

export default async function PublicManageBookingPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ intent?: string }>;
}) {
  const { token } = await params;
  const query = await searchParams;
  const decoded = decodeURIComponent(token);

  const result = await getPublicBookingByToken(decoded);

  if (!result.ok) {
    const title =
      result.reason === "EXPIRED"
        ? "Manage link expired"
        : result.reason === "NOT_FOUND"
          ? "Booking not found"
          : "Invalid manage link";

    const description =
      result.reason === "EXPIRED"
        ? "This secure booking link has expired. Contact your TaRaj Global coordinator if you still need to reschedule."
        : "This booking link is invalid or tampered with. Please use the latest link from your confirmation email.";

    return (
      <div className="hero-glow flex min-h-screen flex-col bg-canvas text-fg-primary">
        <header className="mx-auto flex h-14 w-full max-w-3xl items-center justify-between px-4 sm:px-6">
          <BrandWordmark iconSize={24} />
        </header>
        <main className="mx-auto flex w-full max-w-md flex-1 items-center px-4 py-12">
          <div className="surface-glass w-full rounded-card border border-border-default p-6 text-center">
            <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-warning-soft text-warning">
              <AlertTriangle className="h-5 w-5" strokeWidth={1.5} />
            </div>
            <h1 className="text-lg font-semibold text-fg-primary">{title}</h1>
            <p className="mt-2 text-xs leading-relaxed text-fg-secondary">
              {description}
            </p>
            <div className="mt-5">
              <Button asChild variant="secondary" size="sm">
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

  const intent =
    query.intent === "reschedule" || query.intent === "cancel"
      ? query.intent
      : undefined;

  return (
    <PublicManageBookingView
      token={decoded}
      initialIntent={intent}
      initialData={{
        booking: result.booking,
        slots: result.slots,
      }}
    />
  );
}
