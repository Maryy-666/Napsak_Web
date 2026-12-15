# E-posta merkezi - canlı ortam kurulumu

## Render environment variables

### Frontend service

- `RESEND_API_KEY`: Resend API key (secret).
- `RESEND_FROM_EMAIL`: Resend'de doğrulanmış gönderici, ör. `Ne Yapsak? <iletisim@neyapsak.org>`.
- `RESEND_WEBHOOK_SECRET`: Resend webhook ekranında oluşturulan `whsec_...` signing secret.
- `EMAIL_WEBHOOK_INTERNAL_SECRET`: Frontend ve backend servislerinde aynı, uzun ve rastgele bir secret.
- `BACKEND_URL`: Mevcut backend servisinin HTTPS adresi.

### Backend service

- `EMAIL_WEBHOOK_INTERNAL_SECRET`: Frontend ile birebir aynı değer.
- `DATABASE_URL`: Mevcut PostgreSQL bağlantısı (zaten tanımlı olmalı).

Backend başlangıcında `prestart` komutu Prisma migration'larını uygular ve Prisma Client'ı üretir.

## Resend webhook

1. Resend'de webhook oluştur.
2. Endpoint: `https://neyapsak.org/api/webhooks/resend`
3. Event: `email.received`
4. Oluşturulan signing secret değerini frontend'de `RESEND_WEBHOOK_SECRET` olarak kaydet.

## Gelen e-posta alan adı

Mevcut ana alan adının MX kayıtlarını değiştirmeyin; bu, halihazırda kullanılan e-posta hizmetini kesebilir. Gelen kutusu için Resend'in sağladığı `.resend.app` adresiyle test edin veya yalnızca gelen e-posta için ayrı bir alt alan adı (ör. `posta.neyapsak.org`) tanımlayın. Özel alan adı için Resend panelinde verilen MX kaydını aynen uygulayın.

## Kontrol listesi

- Resend sender domain doğrulandı.
- Render frontend ve backend environment variables eklendi.
- Backend deploy loglarında `prisma migrate deploy` başarılı.
- Resend webhook endpoint'e `email.received` olayı bağlandı.
- Test gönderimi ve test yanıtı gelen kutusunda görüldü.
