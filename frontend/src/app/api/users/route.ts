import { NextResponse } from "next/server";
import { cookies } from "next/headers";

export const dynamic = "force-dynamic";

const BACKEND_URL =
  process.env.BACKEND_URL ||
  process.env.NEXT_PUBLIC_BACKEND_URL ||
  (process.env.NODE_ENV === "development" ? "http://localhost:3001" : "");

export async function GET() {
  const token = cookies().get("session_token")?.value;

  if (!token) {
    return NextResponse.json(
      { success: false, error: "Oturum gerekli." },
      { status: 401 }
    );
  }

  if (!BACKEND_URL) {
    return NextResponse.json(
      { success: false, error: "Backend yapılandırılmamış." },
      { status: 503 }
    );
  }

  try {
    const response = await fetch(`${BACKEND_URL}/users`, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      cache: "no-store",
    });

    const data = await response.json().catch(() => ({
      error: "Backend geçersiz yanıt döndürdü.",
    }));

    return NextResponse.json(data, { status: response.status });
  } catch (error) {
    console.error("[USERS API ERROR]", error);
    return NextResponse.json(
      { success: false, error: "Backend sunucusuna ulaşılamıyor." },
      { status: 502 }
    );
  }
}
