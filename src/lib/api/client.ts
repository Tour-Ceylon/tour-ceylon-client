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
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  const { skipJson = false, headers, ...init } = options;
  const url = `${getApiBaseUrl()}${path.startsWith("/") ? path : `/${path}`}`;

  const response = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...headers,
    },
  });

  if (!response.ok) {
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
