import { useEffect, useState } from "react";
import { useUser } from "@clerk/nextjs";
import { syncCurrentUser } from "@/lib/api/services";
import type { UserResponse } from "@/lib/api/types";

interface UseAuthSyncResult {
  backendUser: UserResponse | null;
  isLoading: boolean;
  error: string | null;
  syncUser: () => Promise<void>;
}

export function useAuthSync(): UseAuthSyncResult {
  const { isSignedIn, isLoaded, user: clerkUser } = useUser();

  const [backendUser, setBackendUser] = useState<UserResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const syncUser = async () => {
    if (!isSignedIn) {
      setBackendUser(null);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const syncedUser = await syncCurrentUser();
      setBackendUser(syncedUser);
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to sync user profile";
      setError(errorMessage);
      setBackendUser(null);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!isLoaded) return;

    if (!isSignedIn) {
      setBackendUser(null);
      setError(null);
      return;
    }

    void syncUser();
  }, [isLoaded, isSignedIn, clerkUser?.id]);

  return {
    backendUser,
    isLoading,
    error,
    syncUser,
  };
}
