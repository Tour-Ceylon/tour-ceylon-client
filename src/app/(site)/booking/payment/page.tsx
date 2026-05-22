import { Suspense } from "react";
import { PaymentDetailsPage } from "@/components/pages/PaymentDetailsPage";

export default function Page() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center text-slate-500 font-medium">Loading payment details...</div>}>
      <PaymentDetailsPage />
    </Suspense>
  );
}
