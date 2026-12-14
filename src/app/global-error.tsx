"use client";

import * as React from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { captureMonitoringException } from "@/lib/monitoring";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  React.useEffect(() => {
    void captureMonitoringException(error, {
      surface: "global_error_boundary",
      digest: error.digest,
    });
  }, [error]);

  return (
    <html lang="en">
      <body className="flex min-h-screen items-center justify-center bg-canvas px-4 text-fg-primary antialiased">
        <div className="surface-card w-full max-w-md space-y-4 rounded-card border border-border-subtle p-8 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-danger-soft text-danger">
            <AlertTriangle className="h-5 w-5" strokeWidth={1.6} />
          </div>
          <h1 className="text-[26px] leading-[1.25] font-semibold tracking-[-0.025em] text-fg-primary">
            Something went wrong
          </h1>
          <p className="text-sm leading-[1.5] text-fg-secondary">
            An unexpected error occurred in DemandFlow Connect. The incident has
            been logged for investigation.
          </p>
          <div className="pt-2">
            <Button size="md" variant="primary" onClick={() => reset()}>
              <RotateCcw className="h-4 w-4" strokeWidth={1.6} />
              Try again
            </Button>
          </div>
        </div>
      </body>
    </html>
  );
}
