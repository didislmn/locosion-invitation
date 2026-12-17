import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !key) return NextResponse.next({ request });

  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  const path = request.nextUrl.pathname;
  const needsAdmin = path === "/admin" || path.startsWith("/admin/");
  const needsCustomer = path === "/account" || path.startsWith("/account/");
  const isLoginPage = path === "/admin/login" || path === "/account/login";
  if (!data?.claims?.sub && !isLoginPage && (needsAdmin || needsCustomer)) {
    const destination = needsAdmin ? "/admin/login" : "/account/login";
    return NextResponse.redirect(new URL(destination, request.url));
  }
  return response;
}

export const config = {
  matcher: ["/admin/:path*", "/account/:path*"],
};
