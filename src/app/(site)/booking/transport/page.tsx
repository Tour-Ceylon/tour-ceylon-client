import { Suspense } from "react";
import { TransportReviewPage } from "@/components/pages/TransportReviewPage";

export default function Page() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center text-muted-foreground font-medium">Loading your transfer…</div>}>
      <TransportReviewPage />
    </Suspense>
  );
}
