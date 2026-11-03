"use client";

import { Suspense } from "react";
import { RequestsPage } from "@/components/pages/RequestsPage";

export default function Page() {
  return (
    <Suspense fallback={<div className="p-6 text-muted-foreground">Loading...</div>}>
      <RequestsPage />
    </Suspense>
  );
}
