export type ApiErrorDetail = string | string[];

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

export const API_BASE_URL = "/api/v1";

function getApiBaseUrl() {
  return API_BASE_URL;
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
  optionalAuth?: boolean;
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  const { skipJson = false, requiresAuth = false, optionalAuth = false, headers, ...init } = options;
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
  } else if (optionalAuth && apiTokenProvider) {
    try {
      const token = await apiTokenProvider();
      if (token) {
        requestHeaders.set("Authorization", `Bearer ${token}`);
      }
    } catch {
      // Guest request: proceed without Authorization header
    }
  }

  const response = await fetch(url, {
    ...init,
    headers: requestHeaders,
  });

  if (!response.ok) {
    // Handle 401 Unauthorized.
    //
    // This deliberately does NOT navigate to /sign-in. It used to, and that
    // caused an infinite redirect loop on every authenticated page:
    //
    //   1. Reaching this branch means a token WAS obtained — the two
    //      "no session" cases above (no provider / getToken() returned null)
    //      throw before the fetch is even made. So a 401 here means Clerk has
    //      an active session and the BACKEND rejected the token (issuer or
    //      audience mismatch, clock skew, a route the server has not deployed
    //      yet), not that the user is signed out.
    //   2. The old code hard-navigated to /sign-in?redirectTo=<current path>.
    //   3. The sign-in page redirects an already-signed-in user straight back
    //      to redirectTo (see its "Redirect already signed-in users" effect).
    //   4. That page refetches, 401s again, and the cycle repeats forever.
    //
    // In other words the redirect was unreachable in the one case it would
    // have been correct for (genuinely no session) and only reachable in the
    // case where it loops. Surfacing the error lets each caller render its own
    // inline failure state, and pages that actually need a signed-in user
    // still gate on Clerk's own isLoaded/isSignedIn.
    if (response.status === 401) {
      throw new ApiError(
        401,
        requiresAuth
          ? "Your session could not be verified. Please try again or sign in."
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