import { NextResponse } from "next/server";
import { cookies } from "next/headers";

export const dynamic = "force-dynamic";

const BACKEND_URL = process.env.BACKEND_URL || process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:3001";

export async function GET() {
  const token = (await cookies()).get("session_token")?.value;
  if (!token) {
    return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  }

  try {
    const response = await fetch(`${BACKEND_URL}/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!response.ok) {
      return NextResponse.json({ error: "Geçersiz oturum." }, { status: 401 });
    }

    const data = await response.json();
    if (data?.user?.role !== "ADMIN") {
      return NextResponse.json({ error: "Yönetici yetkisi gerekli." }, { status: 403 });
    }

    return NextResponse.json({ authenticated: true, user: data.user });
  } catch (error) {
    console.error("[ADMIN SESSION CHECK]", error);
    return NextResponse.json({ error: "Oturum doğrulanamadı." }, { status: 502 });
  }
}
