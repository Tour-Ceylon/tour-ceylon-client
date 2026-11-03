"use client";

import { Suspense } from "react";
import { ConfirmationPage } from "@/components/pages/ConfirmationPage";

export default function Page() {
  // ConfirmationPage reads ?ref= from the URL, which needs a Suspense boundary.
  return (
    <Suspense fallback={null}>
      <ConfirmationPage />
    </Suspense>
  );
}
