import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const BACKEND_URL =
  process.env.BACKEND_URL ||
  (process.env.NODE_ENV === "development"
    ? "http://127.0.0.1:8000/api/v1"
    : "https://tour-ceylon-server.vercel.app/api/v1");

const UPSTREAM_TIMEOUT_MS = 25_000;

/**
 * Headers that tell the backend which customer a proxied request is for, signed with a
 * server-only secret. Empty when the secret or the customer IP is unavailable.
 */
function clientIpHeaders(req: NextRequest, path: string): Record<string, string> {
  const secret = process.env.PROXY_SHARED_SECRET?.trim();
  // An invalid header value would be echoed in the thrown error, so never pass one on.
  if (!secret || !/^[\x20-\x7e]+$/.test(secret)) return {};
  if (path !== "transport/bookings" && !path.startsWith("transport/bookings/")) return {};

  const ip =
    req.headers.get("x-real-ip")?.trim() ||
    req.headers.get("x-forwarded-for")?.split(",")[0].trim();
  if (!ip) return {};

  return { "x-proxy-secret": secret, "x-client-ip": ip };
}

async function handleRequest(req: NextRequest, props: { params: Promise<{ path: string[] }> }) {
  const params = await props.params;
  const pathParts = params.path || [];
  if (
    pathParts.some(
      (part) =>
        part === ".." ||
        part.includes("..") ||
        part.includes("\\") ||
        /^https?:/i.test(part)
    )
  ) {
    return NextResponse.json({ detail: "Invalid API path" }, { status: 400 });
  }
  const path = pathParts.join("/");
  const originalUrl = req.nextUrl.pathname;
  const hasTrailingSlash = originalUrl.endsWith("/");
  const searchParams = req.nextUrl.searchParams.toString();
  
  const getTargetUrl = (withSlash: boolean) => {
    const base = `${BACKEND_URL}/${path}`;
    const cleanBase = withSlash ? (base.endsWith("/") ? base : `${base}/`) : (base.endsWith("/") ? base.slice(0, -1) : base);
    return `${cleanBase}${searchParams ? `?${searchParams}` : ""}`;
  };

  const proxyHeaders = clientIpHeaders(req, path);
  const sendsSecret = Object.keys(proxyHeaders).length > 0;

  const executeFetch = async (targetUrl: string) => {
    if (process.env.NODE_ENV === "development") {
      console.log(`[Proxy] ${req.method} -> ${targetUrl}`);
    }
    const headers = new Headers();
    const contentType = req.headers.get("content-type");
    const authorization = req.headers.get("authorization");
    const idempotencyKey = req.headers.get("idempotency-key");
    if (contentType) headers.set("content-type", contentType);
    if (authorization) headers.set("authorization", authorization);
    if (idempotencyKey) headers.set("idempotency-key", idempotencyKey);
    for (const [name, value] of Object.entries(proxyHeaders)) headers.set(name, value);

    let body: any = undefined;
    if (req.method !== "GET" && req.method !== "HEAD") {
      try {
        if (contentType?.includes("application/json")) {
          const jsonBody = await req.json();
          body = JSON.stringify(jsonBody);
        } else {
          body = await req.blob();
        }
      } catch (e) {
        // Body already consumed or empty
      }
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
    try {
      return await fetch(targetUrl, {
        method: req.method,
        headers: headers,
        body: body,
        cache: "no-store",
        // fetch keeps custom headers when it follows a redirect, even to another host.
        redirect: sendsSecret ? "manual" : "follow",
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
  };

  try {
    // Try the first request (matching the original slash state)
    let response = await executeFetch(getTargetUrl(hasTrailingSlash));

    // If it fails with 404, 502, 405, or if we got a 307 redirect (to avoid extra hops), try the alternative
    if (response.status === 404 || response.status === 502 || response.status === 405 || response.status === 307) {
      if (process.env.NODE_ENV === "development") {
        console.log(`[Proxy] Retrying with alternative slash (Status: ${response.status})...`);
      }
      const retryResponse = await executeFetch(getTargetUrl(!hasTrailingSlash));
      if (retryResponse.ok) {
        response = retryResponse;
      }
    }

    const responseHeaders = new Headers(response.headers);
    responseHeaders.delete("content-encoding");
    responseHeaders.delete("content-length");
    responseHeaders.delete("transfer-encoding");

    // Stream the response directly to avoid buffering large payloads
    return new NextResponse(response.body, {
      status: response.status,
      headers: responseHeaders,
    });
  } catch (error) {
    console.error("[Proxy Error]:", error);
    if (error instanceof Error && error.name === "AbortError") {
      return NextResponse.json({ detail: "Upstream request timed out" }, { status: 504 });
    }
    return NextResponse.json(
      { 
        detail: "Proxy error occurred", 
        message: error instanceof Error ? error.message : String(error) 
      }, 
      { status: 502 }
    );
  }
}

export const GET = handleRequest;
export const POST = handleRequest;
export const PUT = handleRequest;
export const PATCH = handleRequest;
export const DELETE = handleRequest;
