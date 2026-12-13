import { NextRequest, NextResponse } from "next/server";

const BACKEND_URL =
  process.env.BACKEND_URL ||
  process.env.NEXT_PUBLIC_BACKEND_URL ||
  (process.env.NODE_ENV === "development" ? "http://localhost:3001" : "");

export async function middleware(request: NextRequest) {
  const token = request.cookies.get("session_token")?.value;

  if (!token || !BACKEND_URL) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  try {
    const response = await fetch(`${BACKEND_URL}/auth/me`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      cache: "no-store",
    });

    if (!response.ok) {
      const redirect = NextResponse.redirect(new URL("/login", request.url));
      redirect.cookies.delete("session_token");
      return redirect;
    }

    const data = await response.json().catch(() => null);

    if (data?.user?.role !== "ADMIN") {
      return NextResponse.redirect(new URL("/", request.url));
    }

    return NextResponse.next();
  } catch {
    // Fail closed: backend verification failures must never expose admin pages.
    return NextResponse.redirect(new URL("/login", request.url));
  }
}

export const config = {
  matcher: ["/admin/:path*"],
};
