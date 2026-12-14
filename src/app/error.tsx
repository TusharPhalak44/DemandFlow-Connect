"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, ArrowLeft, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { captureMonitoringException } from "@/lib/monitoring";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  React.useEffect(() => {
    void captureMonitoringException(error, {
      surface: "app_error_boundary",
      digest: error.digest,
    });
  }, [error]);

  return (
    <main className="flex min-h-[70vh] items-center justify-center bg-canvas px-4 py-12 text-fg-primary">
      <div className="surface-card w-full max-w-md rounded-card border border-border-subtle p-8 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-danger-soft text-danger">
          <AlertTriangle className="h-6 w-6" strokeWidth={1.6} />
        </div>
        <p className="text-xs font-semibold tracking-[0.06em] text-fg-secondary uppercase">
          Unexpected Error
        </p>
        <h1 className="mt-2 text-[26px] leading-[1.25] font-semibold tracking-[-0.025em] text-fg-primary">
          Something went wrong
        </h1>
        <p className="mt-2 text-sm leading-[1.5] text-fg-secondary">
          This view ran into a problem. You can retry the request or return to your dashboard.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Button size="md" variant="primary" onClick={() => reset()}>
            <RotateCcw className="h-4 w-4" strokeWidth={1.6} />
            Try again
          </Button>
          <Button asChild size="md" variant="secondary">
            <Link href="/">
              <ArrowLeft className="h-4 w-4" strokeWidth={1.6} />
              Back to Dashboard
            </Link>
          </Button>
        </div>
      </div>
    </main>
  );
}
