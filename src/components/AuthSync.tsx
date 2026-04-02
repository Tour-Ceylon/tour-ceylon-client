"use client";

import { useEffect } from "react";
import { useAuth } from "@clerk/nextjs";
import { useAuthSync } from "@/hooks/useAuthSync";
import { useTrip } from "@/context/TripContext";
import { setApiAuthTokenProvider } from "@/lib/api/client";

export function AuthSync() {
  const { getToken, isLoaded } = useAuth();
  const { backendUser } = useAuthSync();
  const { setBackendUserId } = useTrip();

  useEffect(() => {
    setApiAuthTokenProvider(async () => {
      if (!isLoaded) {
        return null;
      }

      const token = await getToken();
      return token ?? null;
    });

    return () => {
      setApiAuthTokenProvider(null);
    };
  }, [getToken, isLoaded]);

  useEffect(() => {
    setBackendUserId(backendUser?.id ?? null);
  }, [backendUser?.id, setBackendUserId]);

  return null;
}
