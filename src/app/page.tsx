"use client";

import { HomePage } from "@/components/pages/HomePage";
import { SiteShell } from "@/components/SiteShell";

export default function Page() {
  // Public landing page - no auth required
  // Users can browse without signing in; auth is only required at protected action boundaries
  return (
    <SiteShell>
      <HomePage />
    </SiteShell>
  );
}
