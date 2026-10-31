"use client";

import { Suspense } from "react";
import { SavedPage } from "@/components/pages/SavedPage";

export default function Page() {
  return (
    <Suspense
      fallback={<div className="p-6 text-muted-foreground">Loading...</div>}
    >
      <SavedPage />
    </Suspense>
  );
}
