CREATE TABLE "EmailSend" (
  "id" SERIAL NOT NULL,
  "resendId" TEXT,
  "recipient" TEXT NOT NULL,
  "subject" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'sent',
  "error" TEXT,
  "attachments" JSONB,
  "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "EmailSend_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "EmailSend_sentAt_idx" ON "EmailSend"("sentAt");
CREATE INDEX "EmailSend_recipient_idx" ON "EmailSend"("recipient");

CREATE TABLE "ReceivedEmail" (
  "id" SERIAL NOT NULL,
  "resendId" TEXT NOT NULL,
  "fromAddress" TEXT NOT NULL,
  "toAddresses" TEXT[] NOT NULL,
  "subject" TEXT,
  "textBody" TEXT,
  "htmlBody" TEXT,
  "attachments" JSONB,
  "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "isRead" BOOLEAN NOT NULL DEFAULT false,
  CONSTRAINT "ReceivedEmail_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ReceivedEmail_resendId_key" ON "ReceivedEmail"("resendId");
CREATE INDEX "ReceivedEmail_receivedAt_idx" ON "ReceivedEmail"("receivedAt");
CREATE INDEX "ReceivedEmail_isRead_idx" ON "ReceivedEmail"("isRead");
