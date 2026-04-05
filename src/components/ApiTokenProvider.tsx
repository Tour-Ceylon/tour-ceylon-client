"use client";

import { useEffect } from "react";
import { useAuth } from "@clerk/nextjs";
import { setApiAuthTokenProvider } from "@/lib/api/client";

export function ApiTokenProvider() {
  const { getToken } = useAuth();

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

    return () => setApiAuthTokenProvider(null);
  }, [getToken]);

  return null;
}