"use client";

import { useEffect } from "react";
import { useAuthSync } from "@/hooks/useAuthSync";
import { useTrip } from "@/context/TripContext";

export function AuthSync() {
  const { backendUser } = useAuthSync();
  const { setBackendUserId } = useTrip();

  useEffect(() => {
    setBackendUserId(backendUser?.id ?? null);
  }, [backendUser?.id, setBackendUserId]);

  return null;
}
