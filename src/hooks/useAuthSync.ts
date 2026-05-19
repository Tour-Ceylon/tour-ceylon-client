import { useEffect, useState } from "react";
import { useUser } from "@clerk/nextjs";
import { apiRequest, ApiError } from "@/lib/api/client";
import { syncAuthenticatedUserWithRetry } from "@/lib/auth/auth-completion";
import type { UserResponse } from "@/lib/api/types";

interface UseAuthSyncResult {
  backendUser: UserResponse | null;
  isLoading: boolean;
  error: string | null;
  syncUser: () => Promise<void>;
}

export function useAuthSync(): UseAuthSyncResult {
  const { isSignedIn, isLoaded } = useUser();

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
      const syncedUser = await syncAuthenticatedUserWithRetry();

      const currentUser = await apiRequest<UserResponse>("/users/me", {
        requiresAuth: true,
      });
      
      setBackendUser(currentUser ?? syncedUser);
    } catch (err) {
      const errorMessage =
        err instanceof ApiError ? err.message : "Failed to sync user profile";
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
  }, [isLoaded, isSignedIn]);

  return {
    backendUser,
    isLoading,
    error,
    syncUser,
  };
}
