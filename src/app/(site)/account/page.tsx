"use client";

import { Suspense } from "react";
import { AccountPage } from "@/components/pages/AccountPage";

export default function Page() {
  return (
    <Suspense
      fallback={<div className="p-6 text-muted-foreground">Loading...</div>}
    >
      <AccountPage />
    </Suspense>
  );
}
