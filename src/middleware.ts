import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const ROLE_PERMISSIONS: Record<string, string[]> = {
  "Fleet Manager": [
    "/dashboard",
    "/fleet",
    "/drivers",
    "/trips",
    "/maintenance",
    "/expenses",
    "/analytics",
    "/settings",
  ],
  Dispatcher: ["/dashboard", "/fleet", "/drivers", "/trips", "/maintenance"],
  "Safety Officer": ["/dashboard", "/fleet", "/drivers", "/maintenance"],
  "Financial Analyst": ["/dashboard", "/fleet", "/expenses", "/analytics"],
};

// Lightweight Edge-safe payload decoder for route UX redirects.
// Authoritative HMAC signature verification & RBAC are enforced server-side in src/lib/auth.ts.
function peekSessionPayload(rawCookie: string): { role?: string; exp?: number } | null {
  try {
    const parts = rawCookie.split(".");
    if (parts.length !== 2) return null;
    const base64 = parts[0].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
    const json = atob(padded);
    const parsed = JSON.parse(json) as { role?: string; exp?: number };
    if (!parsed.role || !parsed.exp) return null;
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api") ||
    pathname.includes("favicon.ico") ||
    pathname.endsWith(".svg") ||
    pathname.endsWith(".png") ||
    pathname.endsWith(".webp")
  ) {
    return NextResponse.next();
  }

  const sessionCookie = request.cookies.get("session")?.value;
  const session = sessionCookie ? peekSessionPayload(sessionCookie) : null;

  if (!session) {
    if (pathname !== "/login") {
      const response = NextResponse.redirect(new URL("/login", request.url));
      if (sessionCookie) response.cookies.delete("session");
      return response;
    }
    return NextResponse.next();
  }

  if (pathname === "/login") {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  const allowedPaths = ROLE_PERMISSIONS[session.role || ""] || ["/dashboard"];
  const isAllowed = allowedPaths.some(
    (path) => pathname === path || pathname.startsWith(path + "/")
  );

  if (!isAllowed) {
    const url = new URL("/dashboard", request.url);
    url.searchParams.set("error", "unauthorized");
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|icon.svg).*)"],
};
