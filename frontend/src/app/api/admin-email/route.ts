import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { Resend } from "resend";

export const dynamic = "force-dynamic";

const BACKEND_URL =
  process.env.BACKEND_URL ||
  process.env.NEXT_PUBLIC_BACKEND_URL ||
  (process.env.NODE_ENV === "development" ? "http://localhost:3001" : "");

async function authorizeAdmin() {
  const token = cookies().get("session_token")?.value;
  if (!token || !BACKEND_URL) return { token: null, response: NextResponse.json({ error: "Yönetici oturumu doğrulanamadı." }, { status: token ? 503 : 401 }) };
  const check = await fetch(`${BACKEND_URL}/users`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
  if (!check.ok) return { token: null, response: NextResponse.json({ error: check.status === 403 ? "Yönetici yetkisi gerekiyor." : "Yönetici oturumu doğrulanamadı." }, { status: check.status }) };
  return { token, response: null };
}

export async function GET(request: NextRequest) {
  try {
    const auth = await authorizeAdmin();
    if (auth.response) return auth.response;
    const view = request.nextUrl.searchParams.get("view") === "inbox" ? "inbox" : "history";
    const response = await fetch(`${BACKEND_URL}/emails/${view}`, {
      headers: { Authorization: `Bearer ${auth.token}` },
      cache: "no-store",
    });
    const data = await response.json().catch(() => ({}));
    return NextResponse.json(data, { status: response.status });
  } catch (error) {
    console.error("[ADMIN EMAIL LIST ERROR]", error);
    return NextResponse.json({ error: "E-posta kayıtları alınamadı." }, { status: 502 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await authorizeAdmin();
    if (auth.response) return auth.response;

    const apiKey = process.env.RESEND_API_KEY;
    const from = process.env.RESEND_FROM_EMAIL;
    if (!apiKey || !from) {
      return NextResponse.json({ error: "RESEND_API_KEY ve RESEND_FROM_EMAIL ayarları gerekli." }, { status: 503 });
    }

    const body = await request.json();
    const subject = typeof body.subject === "string" ? body.subject.trim() : "";
    const message = typeof body.message === "string" ? body.message.trim() : "";
    const recipients = Array.isArray(body.recipients) ? body.recipients : [];
    const attachments = Array.isArray(body.attachments) ? body.attachments : [];

    if (!subject || !message) return NextResponse.json({ error: "Konu ve mesaj içeriği zorunludur." }, { status: 400 });

    const recipientStrings: string[] = recipients.filter(
      (email: unknown): email is string => typeof email === "string"
    );
    const normalizedRecipients: string[] = recipientStrings
      .map((email: string) => email.trim().toLowerCase())
      .filter((email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email));
    const uniqueRecipients: string[] = Array.from(new Set<string>(normalizedRecipients));
    if (!uniqueRecipients.length) return NextResponse.json({ error: "En az bir geçerli alıcı seçmelisin." }, { status: 400 });
    if (uniqueRecipients.length > 100) return NextResponse.json({ error: "Tek gönderimde en fazla 100 alıcı seçilebilir." }, { status: 400 });

    const safeAttachments = attachments.filter((file: any) =>
      file && typeof file.filename === "string" && typeof file.content === "string" &&
      /^[A-Za-z0-9+/=]+$/.test(file.content) && file.content.length <= 7_000_000
    );
    if (safeAttachments.length !== attachments.length) return NextResponse.json({ error: "Ek dosyalardan biri geçersiz veya çok büyük." }, { status: 400 });
    const totalBytes = safeAttachments.reduce((sum: number, file: any) => sum + Math.floor(file.content.length * 3 / 4), 0);
    if (totalBytes > 5 * 1024 * 1024) return NextResponse.json({ error: "Ek dosyaların toplam boyutu 5 MB'ı aşamaz." }, { status: 400 });

    const resend = new Resend(apiKey);
    const failed: string[] = [];
    let sent = 0;

    for (const email of uniqueRecipients) {
      const result = await resend.emails.send({
        from,
        to: email,
        subject,
        text: message,
        html: `<div style="font-family:Arial,sans-serif;line-height:1.7;white-space:pre-wrap">${message.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")}</div>`,
        attachments: safeAttachments.map((file: any) => ({ filename: file.filename, content: file.content })),
      });

      const failedSend = Boolean(result.error);
      if (failedSend) failed.push(email);
      else sent += 1;

      try {
        await fetch(`${BACKEND_URL}/emails/history`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${auth.token}` },
          body: JSON.stringify({
            resendId: result.data?.id,
            recipient: email,
            subject,
            body: message,
            status: failedSend ? "failed" : "sent",
            error: result.error?.message,
            attachments: safeAttachments.map((file: any) => ({ filename: file.filename, size: Math.floor(file.content.length * 3 / 4) })),
          }),
          cache: "no-store",
        });
      } catch (logError) {
        console.error("[EMAIL HISTORY WRITE ERROR]", logError);
      }
    }

    return NextResponse.json({
      success: failed.length === 0,
      sent,
      failed,
      message: failed.length ? `${sent} e-posta gönderildi, ${failed.length} e-posta gönderilemedi.` : `${sent} e-posta başarıyla gönderildi.`,
    });
  } catch (error) {
    console.error("[ADMIN EMAIL API ERROR]", error);
    return NextResponse.json({ error: "E-posta gönderilirken beklenmeyen bir hata oluştu." }, { status: 500 });
  }
}
