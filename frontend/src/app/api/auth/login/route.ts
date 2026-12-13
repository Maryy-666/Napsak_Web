import { NextRequest, NextResponse } from "next/server";

const BACKEND_URL =
  process.env.BACKEND_URL ||
  process.env.NEXT_PUBLIC_BACKEND_URL ||
  (process.env.NODE_ENV === "development" ? "http://localhost:3001" : "");

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const email = body.email;
    const password = body.password;

    if (!email || typeof email !== "string" || !email.includes("@")) {
      return NextResponse.json(
        { success: false, error: "Geçerli bir e-posta adresi zorunludur." },
        { status: 400 }
      );
    }

    if (!password || typeof password !== "string") {
      return NextResponse.json(
        { success: false, error: "Şifre zorunludur." },
        { status: 400 }
      );
    }

    if (!BACKEND_URL) {
      return NextResponse.json(
        { success: false, error: "Backend yapılandırılmamış." },
        { status: 503 }
      );
    }

    const response = await fetch(`${BACKEND_URL}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: email.trim().toLowerCase(),
        password,
      }),
      cache: "no-store",
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      return NextResponse.json(
        { success: false, error: data.error || "Giriş başarısız oldu." },
        { status: response.status }
      );
    }

    if (!data.token || !data.expiresAt || !data.user) {
      console.error("[LOGIN API] Backend geçerli oturum bilgisi döndürmedi.");
      return NextResponse.json(
        { success: false, error: "Oturum oluşturulamadı." },
        { status: 502 }
      );
    }

    const nextResponse = NextResponse.json({
      success: true,
      message: data.message || "Giriş başarılı.",
      user: data.user,
    });

    nextResponse.cookies.set("session_token", data.token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      expires: new Date(data.expiresAt),
    });

    return nextResponse;
  } catch (error) {
    console.error("[LOGIN API ERROR]", error);
    return NextResponse.json(
      { success: false, error: "Backend sunucusuna bağlanılamadı." },
      { status: 502 }
    );
  }
}
