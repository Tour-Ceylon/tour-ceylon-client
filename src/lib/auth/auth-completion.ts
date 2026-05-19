import { ApiError, apiRequest } from "@/lib/api/client";
import type { UserResponse } from "@/lib/api/types";

type WaitFunction = (ms: number) => Promise<void>;

const DEFAULT_RETRY_DELAYS_MS = [300, 700, 1400] as const;

const wait: WaitFunction = (ms) =>
  new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });

function isRetryableSyncError(error: unknown): boolean {
  if (!(error instanceof ApiError)) {
    return true;
  }

  return error.status >= 500 || error.status === 429;
}

export function getAuthSyncErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 401) {
      return "Session expired, please try again.";
    }

    if (error.status === 503) {
      return "Server authentication configuration is incomplete. Please try again later.";
    }

    if (error.status === 409) {
      return "We could not sync your account because this email is already linked elsewhere. Please contact support.";
    }

    return error.message || "Unable to finalize your session right now. Please try again.";
  }

  return "Unable to finalize your session right now. Please try again.";
}

export async function syncAuthenticatedUserWithRetry(
  retryDelaysMs: readonly number[] = DEFAULT_RETRY_DELAYS_MS,
): Promise<UserResponse> {
  let lastError: unknown;

  for (let attempt = 0; attempt <= retryDelaysMs.length; attempt += 1) {
    try {
      return await apiRequest<UserResponse>("/users/sync", {
        method: "POST",
        requiresAuth: true,
      });
    } catch (error: unknown) {
      lastError = error;

      if (attempt === retryDelaysMs.length || !isRetryableSyncError(error)) {
        break;
      }

      await wait(retryDelaysMs[attempt]);
    }
  }

  throw lastError;
}