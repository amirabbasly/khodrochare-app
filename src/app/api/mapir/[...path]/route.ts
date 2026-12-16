import { NextRequest, NextResponse } from "next/server";

const UPSTREAM = "https://map.ir/vector/";
const API_KEY = process.env.MAPIR_API_KEY || process.env.NEXT_PUBLIC_MAPIR_API_KEY;

async function proxy(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  const relativePath = path.join("/");
  if (!relativePath || relativePath.split("/").some((part) => part === ".." || !part)) {
    return NextResponse.json({ error: "Invalid map resource path" }, { status: 400 });
  }
  if (!API_KEY) {
    return NextResponse.json({ error: "MAPIR_API_KEY is not configured on the server" }, { status: 503 });
  }

  const target = new URL(relativePath + request.nextUrl.search, UPSTREAM);
  try {
    const upstream = await fetch(target, {
      method: request.method,
      headers: { "x-api-key": API_KEY, "Mapir-SDK": "reactjs" },
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
    const headers = new Headers();
    for (const name of ["content-type", "cache-control", "last-modified", "etag"]) {
      const value = upstream.headers.get(name);
      if (value) headers.set(name, value);
    }
    if (!headers.has("cache-control")) headers.set("cache-control", "public, max-age=300, stale-while-revalidate=3600");
    headers.set("x-mapir-upstream-status", String(upstream.status));
    let body: BodyInit | null = null;
    if (request.method !== "HEAD") {
      const bytes = await upstream.arrayBuffer();
      const contentType = upstream.headers.get("content-type") || "";
      if (relativePath.endsWith("mapir-xyz-style.json") && contentType.includes("json")) {
        const rewrite = (value: unknown): unknown => {
          if (typeof value === "string") {
            return value
              .replace(/https?:\/\/map\.ir\/vector\//g, "/api/mapir/")
              .replace(/^\/vector\//, "/api/mapir/");
          }
          if (Array.isArray(value)) return value.map(rewrite);
          if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, rewrite(child)]));
          return value;
        };
        body = JSON.stringify(rewrite(JSON.parse(new TextDecoder().decode(bytes))));
        headers.set("content-type", "application/json; charset=utf-8");
      } else {
        body = bytes;
      }
    }
    return new NextResponse(body, { status: upstream.status, headers });
  } catch (error) {
    const detail = error instanceof Error ? error.message : "Upstream map request failed";
    console.error("[map.ir proxy] upstream request failed", { path: relativePath, detail });
    return NextResponse.json({ error: "Map provider request failed", detail }, { status: 502 });
  }
}

export const GET = proxy;
export const HEAD = proxy;
