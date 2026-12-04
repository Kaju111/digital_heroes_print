import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({
    request,
  });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },

        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => {
            request.cookies.set(name, value);
          });

          response = NextResponse.next({
            request,
          });

          cookiesToSet.forEach(({ name, value, options }) => {
            response.cookies.set(name, value, options);
          });
        },
      },
    },
  );

  // Check the authenticated Supabase user.
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  const pathname = request.nextUrl.pathname;

  // Protected route groups.
  const isAdminRoute = pathname.startsWith("/admin");

  const isCustomerRoute =
    pathname.startsWith("/dashboard") ||
    pathname === "/proofs" ||
    pathname.startsWith("/proofs/");

  // Redirect helper that preserves refreshed auth cookies.
  function redirectTo(path: string) {
    const url = request.nextUrl.clone();
    url.pathname = path;

    const redirectResponse = NextResponse.redirect(url);

    response.cookies.getAll().forEach((cookie) => {
      redirectResponse.cookies.set(cookie);
    });

    return redirectResponse;
  }

  // Unauthenticated users cannot access protected routes.
  if (authError || !user) {
    return redirectTo("/login");
  }

  // Get the role from the authenticated user's profile.
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  // Deny access if the role cannot be verified.
  if (profileError || !profile) {
    return redirectTo("/login");
  }

  const role = profile.role;

  // Admin pages: admin only.
  if (isAdminRoute) {
    if (role !== "admin") {
      return redirectTo(role === "customer" ? "/dashboard" : "/login");
    }

    return response;
  }

  // Customer pages: customer only.
  if (isCustomerRoute) {
    if (role === "admin") {
      return redirectTo("/admin");
    }

    if (role !== "customer") {
      return redirectTo("/login");
    }
  }

  return response;
}

export const config = {
  matcher: ["/admin/:path*", "/dashboard/:path*", "/proofs/:path*"],
};
