"use client";

import { Suspense } from "react";
import { QuoteRequestPage } from "@/components/pages/QuoteRequestPage";

export default function Page() {
  return (
    <Suspense fallback={<div className="p-6 text-muted-foreground">Loading...</div>}>
      <QuoteRequestPage />
    </Suspense>
  );
}
