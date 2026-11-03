"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useUser } from "@clerk/nextjs";

/**
 * Client-side gate for pages that require a signed-in user.
 *
 * Gates on `isLoaded` before looking at `isSignedIn`, so a signed-in user is
 * never bounced on the first render while Clerk is still resolving.
 *
 * This is deliberately client-side: the Clerk middleware matcher treats
 * /api/v1/* as public and needs CLERK_SECRET_KEY to gate anything server-side,
 * which is absent in local dev, so a server-only guard would silently pass.
 *
 * Shared by /account and /saved so both behave identically.
 */
export function useRequireSignedIn(returnTo: string) {
  const { user, isLoaded, isSignedIn } = useUser();
  const router = useRouter();

  useEffect(() => {
    if (isLoaded && !isSignedIn) {
      router.replace(`/sign-in?redirectTo=${encodeURIComponent(returnTo)}`);
    }
  }, [isLoaded, isSignedIn, returnTo, router]);

  return { user, isLoaded, isSignedIn };
}
