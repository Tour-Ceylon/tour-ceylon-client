"use client";

import { Suspense } from "react";
import { PackagesPage } from "@/components/pages/PackagesPage";

export default function Page() {
  return (
    <Suspense fallback={<div className="p-6 text-muted-foreground">Loading...</div>}>
      <PackagesPage />
    </Suspense>
  );
}
