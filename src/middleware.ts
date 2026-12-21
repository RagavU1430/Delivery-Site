import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const AUTH_ONLY_GUEST_ROUTES = ["/login", "/signup"];

function isProtectedRoute(pathname: string): boolean {
  return (
    pathname === "/" ||
    pathname.startsWith("/complete-profile") ||
    pathname.startsWith("/profile") ||
    pathname.startsWith("/orders") ||
    pathname.startsWith("/feedback") ||
    pathname === "/admin" ||
    pathname.startsWith("/admin/")
  );
}

function isAdminRoute(pathname: string): boolean {
  return pathname === "/admin" || pathname.startsWith("/admin/");
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasAuthCookie = request.cookies
    .getAll()
    .some((cookie) => cookie.name.startsWith("sb-") && cookie.name.includes("auth-token"));
  const isGuestRoute = AUTH_ONLY_GUEST_ROUTES.some((route) =>
    pathname.startsWith(route)
  );
  const needsAuthCheck = isProtectedRoute(pathname) || isGuestRoute;

  // Fast path: if there is no Supabase auth cookie, skip auth client setup
  if (!hasAuthCookie) {
    if (isProtectedRoute(pathname)) {
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      return NextResponse.redirect(url);
    }
    return NextResponse.next({ request });
  }

  // Public storefront/cart routes do not need a session refresh round-trip.
  if (!needsAuthCheck) {
    return NextResponse.next({ request });
  }

  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(
          cookiesToSet: {
            name: string;
            value: string;
            options?: CookieOptions;
          }[]
        ) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  let isAuthenticated: boolean;

  if (isAdminRoute(pathname)) {
    // Admin routes require a server-verified user, never a raw cookie session.
    const {
      data: { user },
    } = await supabase.auth.getUser();
    isAuthenticated = Boolean(user);
  } else {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    isAuthenticated = Boolean(session);
  }

  if (isAuthenticated && isGuestRoute) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    return NextResponse.redirect(url);
  }

  if (!isAuthenticated && isProtectedRoute(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  if (isAdminRoute(pathname)) {
    supabaseResponse.headers.set("Cache-Control", "no-store, max-age=0");
    supabaseResponse.headers.set("X-Robots-Tag", "noindex, nofollow");
    supabaseResponse.headers.set("X-Frame-Options", "DENY");
    supabaseResponse.headers.set("Referrer-Policy", "no-referrer");
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|api/|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
