import { Suspense } from "react";
import { PayLinkPage } from "@/components/pages/PayLinkPage";

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center text-muted-foreground font-medium">Loading your booking…</div>}>
      <PayLinkPage token={token} />
    </Suspense>
  );
}
