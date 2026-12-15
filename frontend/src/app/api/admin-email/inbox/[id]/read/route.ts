import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";

const BACKEND_URL =
  process.env.BACKEND_URL ||
  process.env.NEXT_PUBLIC_BACKEND_URL ||
  (process.env.NODE_ENV === "development" ? "http://localhost:3001" : "");

export async function PATCH(_request: NextRequest, context: { params: { id: string } }) {
  const token = cookies().get("session_token")?.value;
  if (!token) return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  if (!BACKEND_URL) return NextResponse.json({ error: "Backend yapılandırılmamış." }, { status: 503 });

  try {
    const response = await fetch(`${BACKEND_URL}/emails/inbox/${context.params.id}/read`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    const data = await response.json().catch(() => ({}));
    return NextResponse.json(data, { status: response.status });
  } catch {
    return NextResponse.json({ error: "E-posta güncellenemedi." }, { status: 502 });
  }
}
