import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const BACKEND_URL = process.env.BACKEND_URL || "https://tour-ceylon-server.vercel.app/api/v1";

async function handleRequest(req: NextRequest, props: { params: Promise<{ path: string[] }> }) {
  const params = await props.params;
  const pathParts = params.path || [];
  const path = pathParts.join("/");
  const originalUrl = req.nextUrl.pathname;
  const hasTrailingSlash = originalUrl.endsWith("/");
  const searchParams = req.nextUrl.searchParams.toString();
  
  const getTargetUrl = (withSlash: boolean) => {
    const base = `${BACKEND_URL}/${path}`;
    const cleanBase = withSlash ? (base.endsWith("/") ? base : `${base}/`) : (base.endsWith("/") ? base.slice(0, -1) : base);
    return `${cleanBase}${searchParams ? `?${searchParams}` : ""}`;
  };

  const executeFetch = async (targetUrl: string) => {
    if (process.env.NODE_ENV === "development") {
      console.log(`[Proxy] ${req.method} -> ${targetUrl}`);
    }
    const headers = new Headers();
    const contentType = req.headers.get("content-type");
    const authorization = req.headers.get("authorization");
    if (contentType) headers.set("content-type", contentType);
    if (authorization) headers.set("authorization", authorization);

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

    return await fetch(targetUrl, {
      method: req.method,
      headers: headers,
      body: body,
      cache: "no-store",
    });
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
