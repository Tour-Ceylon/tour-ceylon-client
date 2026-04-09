"use client";

import { useEffect } from "react";
import { useAuth, useClerk } from "@clerk/nextjs";
import {
  setApiAuthTokenProvider,
  setApiUnauthorizedHandler,
} from "@/lib/api/client";

export function ApiTokenProvider() {
  const { getToken } = useAuth();
  const clerk = useClerk();

  useEffect(() => {
    setApiAuthTokenProvider(async () => {
      try {
        const templateToken = await getToken({ template: "travel_tours" });
        if (templateToken) {
          return templateToken;
        }

        return await getToken();
      } catch {
        try {
          return await getToken();
        } catch {
          return null;
        }
      }
    });

    setApiUnauthorizedHandler(() => {
      if (typeof window === "undefined") {
        return;
      }

      const currentPath = `${window.location.pathname}${window.location.search}`;
      clerk.openSignIn({
        fallbackRedirectUrl: currentPath,
        forceRedirectUrl: currentPath,
      });
    });

    return () => {
      setApiAuthTokenProvider(null);
      setApiUnauthorizedHandler(null);
    };
  }, [clerk, getToken]);

  return null;
}