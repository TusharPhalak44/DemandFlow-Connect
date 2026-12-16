import Link from "next/link";
import { ArrowLeft, Calendar, Compass } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas px-4 py-12 text-fg-primary">
      <div className="surface-card w-full max-w-md rounded-card border border-border-subtle p-8 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-accent-soft text-accent">
          <Compass className="h-6 w-6" strokeWidth={1.6} />
        </div>
        <p className="text-xs font-semibold tracking-[0.06em] text-fg-secondary uppercase">
          404 · Page Not Found
        </p>
        <h1 className="mt-2 text-[26px] leading-[1.25] font-semibold tracking-[-0.025em] text-fg-primary">
          We couldn&apos;t find that page
        </h1>
        <p className="mt-2 text-sm leading-[1.5] text-fg-secondary">
          The link may have expired, moved, or been removed from your workspace.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Button asChild size="md" variant="primary">
            <Link href="/">
              <ArrowLeft className="h-4 w-4" strokeWidth={1.6} />
              Back to Dashboard
            </Link>
          </Button>
          <Button asChild size="md" variant="secondary">
            <Link href="/calendar">
              <Calendar className="h-4 w-4" strokeWidth={1.6} />
              Open Calendar
            </Link>
          </Button>
        </div>
      </div>
    </main>
  );
}
