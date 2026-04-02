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

const DEFAULT_BASE_URL = "http://localhost:8000/api/v1";
type ApiTokenProvider = () => Promise<string | null>;

let apiTokenProvider: ApiTokenProvider | null = null;

export function setApiAuthTokenProvider(provider: ApiTokenProvider | null) {
  apiTokenProvider = provider;
}

function getApiBaseUrl() {
  const base = process.env.NEXT_PUBLIC_API_BASE_URL || DEFAULT_BASE_URL;
  return base.replace(/\/$/, "");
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
    // Handle 401 Unauthorized — redirect to sign-in
    if (response.status === 401) {
      if (typeof window !== "undefined") {
        const currentPath = window.location.pathname + window.location.search;

        if (!window.location.pathname.startsWith("/sign-in")) {
          const signInUrl = `/sign-in?redirectTo=${encodeURIComponent(currentPath)}`;
          window.location.href = signInUrl;
        }
      }
      
      throw new ApiError(401, "Session expired. Redirecting to sign-in...");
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

  const data = (await response.json()) as T;
  return data;
}
