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
      <body className="flex min-h-screen items-center justify-center bg-canvas px-4 text-fg-primary">
        <div className="w-full max-w-md space-y-4 rounded-card border border-border-default bg-surface p-6 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-danger-soft text-danger">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <h1 className="text-lg font-semibold tracking-[-0.02em] text-fg-primary">
            Something went wrong
          </h1>
          <p className="text-xs leading-relaxed text-fg-secondary">
            An unexpected error occurred in DemandFlow Connect. The incident has
            been logged for investigation.
          </p>
          <Button size="sm" variant="primary" onClick={() => reset()}>
            <RotateCcw className="h-3.5 w-3.5" />
            Try again
          </Button>
        </div>
      </body>
    </html>
  );
}
