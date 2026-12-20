import { NextResponse, type NextRequest } from "next/server";

import { getSessionPayload } from "@/lib/auth/session";

// Route-level authentication boundary (Batch 17). Optimistic-only check
// (cookie/JWT decrypt, no DB call) — this is a first line of defense, not
// the only one. Every page and server action this protects keeps its own
// real check underneath, untouched. See
// docs/security/ROUTE_AUTHENTICATION_FIX.md for the full rationale and
// docs/CURRENT_STATE.md for the public-route allowlist.
const PUBLIC_PAGE_ROUTES = ["/login", "/pilot"];

// /api/me deliberately returns `{ user: null }` rather than an error when
// signed out (see app/api/me/route.ts) — do not change that contract here.
const PUBLIC_API_ROUTES = ["/api/health", "/api/me"];

function matchesRoute(pathname: string, routes: string[]) {
  return routes.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  );
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const session = await getSessionPayload();

  // Already-signed-in users shouldn't see the login screen again.
  if (pathname === "/login" && session?.userId) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  if (matchesRoute(pathname, PUBLIC_PAGE_ROUTES)) {
    return NextResponse.next();
  }

  if (pathname.startsWith("/api/")) {
    if (matchesRoute(pathname, PUBLIC_API_ROUTES)) {
      return NextResponse.next();
    }

    // Additive safety net: every non-public API route already checks
    // getCurrentUser() itself (see app/api/attachments, app/api/reports).
    // This catches a future route that forgets to.
    if (!session?.userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    return NextResponse.next();
  }

  // Every other page requires a session.
  if (!session?.userId) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirectTo", `${pathname}${search}`);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
