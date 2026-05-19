"use client";

import { useEffect } from "react";
import { useAuth } from "@clerk/nextjs";
import { setApiAuthTokenProvider } from "@/lib/api/client";

export function ApiTokenProvider() {
  const { getToken } = useAuth();

  useEffect(() => {
    setApiAuthTokenProvider(async () => {
      try {
        // Get the default token without specifying a template name
        // This avoids the 404 error for the missing "travel_tours" template
        const token = await getToken();
        return token;
      } catch (error) {
        console.warn("Failed to get auth token:", error);
        return null;
      }
    });

    return () => setApiAuthTokenProvider(null);
  }, [getToken]);

  return null;
}
