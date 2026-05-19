import { Suspense } from "react";
import { ContactDetailsPage } from "@/components/pages/ContactDetailsPage";

export default function Page() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center text-slate-500 font-medium">Loading contact details...</div>}>
      <ContactDetailsPage />
    </Suspense>
  );
}
