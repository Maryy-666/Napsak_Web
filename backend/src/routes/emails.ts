import { Router } from "express";
import { authenticate, requireAdmin } from "../middleware/auth.js";
import prisma from "../db.js";

const router = Router();

router.get("/history", authenticate, requireAdmin, async (_req, res) => {
  try {
    const items = await prisma.emailSend.findMany({ orderBy: { sentAt: "desc" }, take: 250 });
    res.json(items);
  } catch (error) {
    console.error("EMAIL HISTORY ERROR:", error);
    res.status(500).json({ error: "Gönderim geçmişi alınamadı." });
  }
});

router.post("/history", authenticate, requireAdmin, async (req, res) => {
  try {
    const { resendId, recipient, subject, body, status, error, attachments } = req.body ?? {};
    if (typeof recipient !== "string" || typeof subject !== "string" || typeof body !== "string") {
      return res.status(400).json({ error: "Gönderim kaydı eksik." });
    }
    const item = await prisma.emailSend.create({
      data: {
        resendId: typeof resendId === "string" ? resendId : null,
        recipient,
        subject,
        body,
        status: status === "failed" ? "failed" : "sent",
        error: typeof error === "string" ? error.slice(0, 1000) : null,
        attachments: Array.isArray(attachments) ? attachments : undefined,
      },
    });
    res.status(201).json(item);
  } catch (error) {
    console.error("EMAIL HISTORY CREATE ERROR:", error);
    res.status(500).json({ error: "Gönderim kaydedilemedi." });
  }
});

router.get("/inbox", authenticate, requireAdmin, async (_req, res) => {
  try {
    const items = await prisma.receivedEmail.findMany({ orderBy: { receivedAt: "desc" }, take: 250 });
    res.json(items);
  } catch (error) {
    console.error("EMAIL INBOX ERROR:", error);
    res.status(500).json({ error: "Gelen kutusu alınamadı." });
  }
});

router.patch("/inbox/:id/read", authenticate, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: "Geçersiz e-posta ID." });
    const item = await prisma.receivedEmail.update({ where: { id }, data: { isRead: true } });
    res.json(item);
  } catch (error) {
    console.error("EMAIL INBOX READ ERROR:", error);
    res.status(500).json({ error: "E-posta güncellenemedi." });
  }
});

router.post("/inbound", async (req, res) => {
  try {
    const expected = process.env.EMAIL_WEBHOOK_INTERNAL_SECRET;
    const supplied = req.headers["x-email-webhook-secret"];
    if (!expected || supplied !== expected) {
      return res.status(401).json({ error: "Webhook doğrulanamadı." });
    }

    const { resendId, fromAddress, toAddresses, subject, textBody, htmlBody, attachments, receivedAt } = req.body ?? {};
    if (typeof resendId !== "string" || typeof fromAddress !== "string" || !Array.isArray(toAddresses)) {
      return res.status(400).json({ error: "Gelen e-posta verisi geçersiz." });
    }

    const item = await prisma.receivedEmail.upsert({
      where: { resendId },
      create: {
        resendId,
        fromAddress,
        toAddresses: toAddresses.filter((v: unknown): v is string => typeof v === "string"),
        subject: typeof subject === "string" ? subject : null,
        textBody: typeof textBody === "string" ? textBody : null,
        htmlBody: typeof htmlBody === "string" ? htmlBody : null,
        attachments: Array.isArray(attachments) ? attachments : undefined,
        receivedAt: receivedAt ? new Date(receivedAt) : new Date(),
      },
      update: {},
    });
    res.status(201).json({ success: true, id: item.id });
  } catch (error) {
    console.error("EMAIL INBOUND SAVE ERROR:", error);
    res.status(500).json({ error: "Gelen e-posta kaydedilemedi." });
  }
});

export default router;
