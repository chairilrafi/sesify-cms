# Module Subscription (Billing Client)

- Owner: `/billing` ([BillingPage.tsx](../../src/app/BillingPage.tsx)) menampilkan status langganan, order, dan invoice. Tombol pilih atau perpanjang paket membuka `/billing/portal`.
- Billing portal: [BillingPortalPage.tsx](../../src/app/BillingPortalPage.tsx) menggunakan API untuk paket, promo, metode pembayaran, pembuatan order, unggah bukti dan status pembayaran. Status dipastikan lewat respons API; order pending tidak dianggap berhasil.
- Superadmin: `/console/subscriptions` ([ConsoleSubscriptionsPage.tsx](../../src/app/ConsoleSubscriptionsPage.tsx)) menyediakan peninjauan bukti dan persetujuan order.
- Pengaturan platform superadmin: `/console/platform-settings` ([ConsolePlatformSettingsPage.tsx](../../src/app/ConsolePlatformSettingsPage.tsx)) mengelola gateway, trial, rekening transfer dan QRIS melalui API platform settings. Saat ini halaman diakses melalui URL langsung.
- Service: [service.ts](../../src/features/subscription/service.ts). Spesifikasi antarmuka: [billing portal](../superpowers/specs/2026-12-31-billing-portal-prototype-alignment-spec.md).
- Hardening backend untuk otorisasi owner dan pencegahan order duplikat dilacak pada SES-193 dan SES-194.
