export type ApiErrorDetail = string | string[];

import { dispatchOpenAuthModal } from "@/components/auth/AuthModalProvider";

export class ApiError extends Error {
  status: number;
  detail: ApiErrorDetail;

  constructor(status: number, detail: ApiErrorDetail) {
    const message = Array.isArray(detail) ? detail.join("; ") : detail;
    super(message || `API request failed with status ${status}`);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
  }
}

type ApiTokenProvider = () => Promise<string | null>;

let apiTokenProvider: ApiTokenProvider | null = null;

export function setApiAuthTokenProvider(provider: ApiTokenProvider | null) {
  apiTokenProvider = provider;
}

function getApiBaseUrl() {
  return "/api/v1";
}

function normalizeDetail(payload: unknown): ApiErrorDetail {
  if (typeof payload === "string") {
    return payload;
  }

  if (
    typeof payload === "object" &&
    payload !== null &&
    "detail" in payload
  ) {
    const detail = (payload as { detail?: unknown }).detail;

    if (typeof detail === "string") {
      return detail;
    }

    if (Array.isArray(detail)) {
      const messages = detail
        .map((entry) => {
          if (typeof entry === "string") {
            return entry;
          }
          if (typeof entry === "object" && entry !== null && "msg" in entry) {
            const msg = (entry as { msg?: unknown }).msg;
            return typeof msg === "string" ? msg : null;
          }
          return null;
        })
        .filter((entry): entry is string => Boolean(entry));

      return messages.length > 0 ? messages : "Request validation failed";
    }
  }

  return "Unexpected API error";
}

export interface ApiRequestOptions extends RequestInit {
  skipJson?: boolean;
  requiresAuth?: boolean;
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  const { skipJson = false, requiresAuth = false, headers, ...init } = options;
  const url = `${getApiBaseUrl()}${path.startsWith("/") ? path : `/${path}`}`;

  const requestHeaders = new Headers({
    "Content-Type": "application/json",
  });

  if (headers) {
    new Headers(headers).forEach((value, key) => {
      requestHeaders.set(key, value);
    });
  }

  if (requiresAuth) {
    if (!apiTokenProvider) {
      throw new ApiError(401, "Authenticated request failed: token provider is not configured.");
    }

    const token = await apiTokenProvider();
    if (!token) {
      throw new ApiError(401, "Authenticated request failed: unable to obtain Clerk token.");
    }

    requestHeaders.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch(url, {
    ...init,
    headers: requestHeaders,
  });

  if (!response.ok) {
    // Handle 401 Unauthorized - only force redirect when this request required auth.
    if (response.status === 401) {
      const onAuthPage =
        typeof window !== "undefined" &&
        (window.location.pathname.startsWith("/sign-in") ||
          window.location.pathname.startsWith("/sign-up"));
      if (requiresAuth && typeof window !== "undefined" && !onAuthPage) {
        const currentPath = window.location.pathname + window.location.search;
        window.location.href = `/sign-in?redirectTo=${encodeURIComponent(currentPath)}`;
      }

      throw new ApiError(
        401,
        requiresAuth
          ? "Session expired. Please sign in to continue."
          : "Unauthorized request. Please sign in and try again."
      );
    }

    let payload: unknown = null;
    try {
      payload = await response.json();
    } catch {
      try {
        payload = await response.text();
      } catch {
        payload = null;
      }
    }

    throw new ApiError(response.status, normalizeDetail(payload));
  }

  if (response.status === 204 || skipJson) {
    return undefined as T;
  }

  const rawBody = await response.text();
  if (!rawBody.trim()) {
    return undefined as T;
  }

  return JSON.parse(rawBody) as T;
}
