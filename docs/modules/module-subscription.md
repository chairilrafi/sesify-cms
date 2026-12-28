# Module Subscription (Billing Client)

- Owner: `/billing` ([BillingPage.tsx](../../src/app/BillingPage.tsx)) — status langganan/trial, banner terkunci bila `suspended`, buat order dari master `plans` (snapshot harga & fitur, dukungan kode promo `SESIFY20`, metode manual & gateway), upload bukti transfer, dan tabel riwayat invoice.
- Superadmin: `/console/subscriptions` ([ConsoleSubscriptionsPage.tsx](../../src/app/ConsoleSubscriptionsPage.tsx)) — filter status, preview bukti bayar, tombol Approve (aktifkan tenant & paket) & Reject (dengan catatan).
- Service: [service.ts](../../src/features/subscription/service.ts).
