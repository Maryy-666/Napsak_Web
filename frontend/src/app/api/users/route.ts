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
    const response = await fetch(`${BACKEND_URL}/users`, {
      method: "GET",
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });

    const data = await response.json().catch(() => ({ error: "Geçersiz sunucu yanıtı." }));
    return NextResponse.json(data, { status: response.status });
  } catch (error) {
    console.error("[USERS API ERROR]", error);
    return NextResponse.json({ error: "Backend sunucusuna bağlanılamadı." }, { status: 502 });
  }
}
