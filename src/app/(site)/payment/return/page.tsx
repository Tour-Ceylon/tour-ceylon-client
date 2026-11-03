import { Suspense } from "react";
import { PaymentReturnPage } from "@/components/pages/PaymentReturnPage";

export default function Page() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center text-muted-foreground font-medium">Checking your payment…</div>}>
      <PaymentReturnPage />
    </Suspense>
  );
}
