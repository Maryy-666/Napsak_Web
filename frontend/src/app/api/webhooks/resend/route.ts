import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";

export const dynamic = "force-dynamic";

const BACKEND_URL =
  process.env.BACKEND_URL ||
  process.env.NEXT_PUBLIC_BACKEND_URL ||
  (process.env.NODE_ENV === "development" ? "http://localhost:3001" : "");

export async function POST(request: NextRequest) {
  try {
    const apiKey = process.env.RESEND_API_KEY;
    const secret = process.env.RESEND_WEBHOOK_SECRET;
    const internalSecret = process.env.EMAIL_WEBHOOK_INTERNAL_SECRET;
    if (!apiKey || !secret || !internalSecret || !BACKEND_URL) {
      return NextResponse.json({ error: "Webhook yapılandırması eksik." }, { status: 503 });
    }

    const payload = await request.text();
    const resend = new Resend(apiKey);
    const event = resend.webhooks.verify({
      payload,
      headers: {
        "svix-id": request.headers.get("svix-id") || "",
        "svix-timestamp": request.headers.get("svix-timestamp") || "",
        "svix-signature": request.headers.get("svix-signature") || "",
      },
      secret,
    });

    if (event.type !== "email.received") return NextResponse.json({ received: true });

    const emailId = (event.data as any)?.email_id;
    if (typeof emailId !== "string") return NextResponse.json({ error: "Gelen e-posta kimliği bulunamadı." }, { status: 400 });

    const { data, error } = await resend.emails.receiving.get(emailId);
    if (error || !data) {
      console.error("[RESEND INBOUND RETRIEVE ERROR]", error);
      return NextResponse.json({ error: "Gelen e-posta içeriği alınamadı." }, { status: 502 });
    }

    const saved = await fetch(`${BACKEND_URL}/emails/inbound`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-email-webhook-secret": internalSecret,
      },
      body: JSON.stringify({
        resendId: data.id,
        fromAddress: data.from,
        toAddresses: data.to || [],
        subject: data.subject,
        textBody: data.text,
        htmlBody: data.html,
        attachments: data.attachments || [],
        receivedAt: data.created_at,
      }),
      cache: "no-store",
    });

    if (!saved.ok) {
      console.error("[INBOUND EMAIL SAVE FAILED]", await saved.text());
      return NextResponse.json({ error: "Gelen e-posta kaydedilemedi." }, { status: 502 });
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("[RESEND WEBHOOK ERROR]", error);
    return NextResponse.json({ error: "Webhook doğrulaması veya işlenmesi başarısız oldu." }, { status: 400 });
  }
}
