"use client";

import { Suspense } from "react";
import { BrowsePage } from "@/components/pages/BrowsePage";

export default function Page() {
  return (
    <Suspense fallback={<div className="p-6 text-muted-foreground">Loading...</div>}>
      <BrowsePage />
    </Suspense>
  );
}
