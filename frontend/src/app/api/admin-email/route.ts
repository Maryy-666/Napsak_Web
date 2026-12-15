import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { Resend } from "resend";

export const dynamic = "force-dynamic";

const BACKEND_URL =
  process.env.BACKEND_URL ||
  process.env.NEXT_PUBLIC_BACKEND_URL ||
  (process.env.NODE_ENV === "development" ? "http://localhost:3001" : "");

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export async function POST(request: NextRequest) {
  try {
    const token = cookies().get("session_token")?.value;
    if (!token) {
      return NextResponse.json({ error: "Yönetici oturumu gerekli." }, { status: 401 });
    }

    if (!BACKEND_URL) {
      return NextResponse.json({ error: "Backend yapılandırılmamış." }, { status: 503 });
    }

    // The backend's admin-only users endpoint validates the session and role.
    const authCheck = await fetch(`${BACKEND_URL}/users`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });

    if (!authCheck.ok) {
      return NextResponse.json(
        { error: authCheck.status === 403 ? "Bu işlem için yönetici yetkisi gerekiyor." : "Yönetici oturumu doğrulanamadı." },
        { status: authCheck.status }
      );
    }

    const apiKey = process.env.RESEND_API_KEY;
    const from = process.env.RESEND_FROM_EMAIL;
    if (!apiKey || !from) {
      return NextResponse.json(
        { error: "E-posta servisi henüz yapılandırılmamış. RESEND_API_KEY ve RESEND_FROM_EMAIL ayarları gerekli." },
        { status: 503 }
      );
    }

    const body = await request.json();
    const subject = typeof body.subject === "string" ? body.subject.trim() : "";
    const message = typeof body.message === "string" ? body.message.trim() : "";
    const recipients = Array.isArray(body.recipients) ? body.recipients : [];

    if (!subject || !message) {
      return NextResponse.json({ error: "Konu ve mesaj içeriği zorunludur." }, { status: 400 });
    }

    const uniqueRecipients = [...new Set(
      recipients
        .filter((email: unknown): email is string => typeof email === "string")
        .map((email: string) => email.trim().toLowerCase())
        .filter((email: string) => /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email))
    )];

    if (uniqueRecipients.length === 0) {
      return NextResponse.json({ error: "En az bir geçerli alıcı seçmelisin." }, { status: 400 });
    }
    if (uniqueRecipients.length > 100) {
      return NextResponse.json({ error: "Tek gönderimde en fazla 100 alıcı seçilebilir." }, { status: 400 });
    }

    const resend = new Resend(apiKey);
    const safeMessage = escapeHtml(message).replace(/\\n/g, "<br />");
    let sent = 0;
    const failed: string[] = [];

    // Send separately so recipients cannot see one another's email addresses.
    for (const email of uniqueRecipients) {
      const result = await resend.emails.send({
        from,
        to: email,
        subject,
        text: message,
        html: `<div style="font-family:Arial,sans-serif;line-height:1.7;white-space:normal">${safeMessage}</div>`,
      });

      if (result.error) {
        failed.push(email);
        console.error("[ADMIN EMAIL SEND ERROR]", result.error);
      } else {
        sent += 1;
      }
    }

    return NextResponse.json({
      success: failed.length === 0,
      sent,
      failed,
      message: failed.length
        ? `${sent} e-posta gönderildi, ${failed.length} e-posta gönderilemedi.`
        : `${sent} e-posta başarıyla gönderildi.`,
    });
  } catch (error) {
    console.error("[ADMIN EMAIL API ERROR]", error);
    return NextResponse.json({ error: "E-posta gönderilirken beklenmeyen bir hata oluştu." }, { status: 500 });
  }
}
