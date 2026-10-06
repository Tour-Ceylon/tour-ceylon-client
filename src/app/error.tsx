"use client";

import { useEffect } from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/states";

/**
 * Route-level error boundary. The app had none, so an uncaught render error
 * fell through to Next's default overlay in dev and a blank frame in prod.
 */
export default function RouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Route error:", error);
  }, [error]);

  return (
    <div className="min-h-screen bg-background flex items-center">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 w-full">
        <ErrorState
          title="This page hit a snag"
          description="The page could not be displayed. Trying again usually clears it."
          actions={
            <Button
              onClick={reset}
              className="rounded-2xl h-14 px-10 font-black uppercase tracking-widest shadow-xl shadow-primary/20"
            >
              <RefreshCw className="w-4 h-4" /> Try again
            </Button>
          }
        />
      </div>
    </div>
  );
}
