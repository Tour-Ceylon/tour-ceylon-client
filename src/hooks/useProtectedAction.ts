"use client";

import { useAuth, useClerk } from "@clerk/nextjs";

export function useProtectedAction<TArgs extends unknown[]>(
  onAuthenticated: (...args: TArgs) => void | Promise<void>
) {
  const { isSignedIn } = useAuth();
  const clerk = useClerk();

  const trigger = async (...args: TArgs) => {
    if (isSignedIn) {
      await onAuthenticated(...args);
      return true;
    }

    const currentPath = `${window.location.pathname}${window.location.search}`;
    clerk.openSignIn({
      fallbackRedirectUrl: currentPath,
      forceRedirectUrl: currentPath,
    });
    return false;
  };

  return trigger;
}
