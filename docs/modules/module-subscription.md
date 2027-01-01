# Module Subscription (Billing Client)

- Owner: `/billing` ([BillingPage.tsx](../../src/app/BillingPage.tsx)) menampilkan status langganan, order, dan nomor invoice (`INV-SUB-YYYYMM-XXXXXXXX`). Kolom **Aksi** (atau klik baris) membuka `OrderDetailSidePanel` ([OrderDetailSidePanel.tsx](../../src/features/subscription/OrderDetailSidePanel.tsx)) berisi snapshot paket/fitur, rincian harga & promo, preview bukti transfer, serta tombol **Download Invoice (PDF)** langsung via blob (tanpa tab baru). Tombol pilih atau perpanjang paket membuka `/billing/portal`.
- Billing portal: [BillingPortalPage.tsx](../../src/app/BillingPortalPage.tsx) menggunakan API untuk paket, promo, metode pembayaran, pembuatan order, unggah bukti dan status pembayaran. Status dipastikan lewat respons API; order pending tidak dianggap berhasil.
- Transfer manual menampilkan rekening dalam daftar yang dapat dibuka, dengan tombol salin di samping nomor rekening. Bukti transfer diunggah pada bagian terpisah setelah transfer.
- Status order yang belum dapat dipastikan menggunakan ilustrasi kendala billing dan menyediakan aksi untuk memperbarui status serta memeriksa riwayat.
- Status menunggu pembayaran memakai ilustrasi pembayaran tertunda; logo pada header portal memakai badge yang sama dengan sidebar CMS.
- Superadmin: `/console/subscriptions` ([ConsoleSubscriptionsPage.tsx](../../src/app/ConsoleSubscriptionsPage.tsx)) menggunakan `OrderDetailSidePanel` yang sama untuk detail transaksi, preview bukti transfer, aksi `Approve`/`Reject`, dan **Download Invoice (PDF)**.
- Pengaturan platform superadmin: `/console/platform-settings` ([ConsolePlatformSettingsPage.tsx](../../src/app/ConsolePlatformSettingsPage.tsx)) diakses dari menu sidebar superadmin **Billing & Trial** dengan 3 tab (**Pembayaran**, **Bank**, **Trial**), terhubung langsung ke `/api/console/v1/platform-settings` dan `/api/console/v1/platform-banks` (autosave toggle + `ConfirmDialog` untuk aksi kritikal, CRUD multi-bank via `SidePanel` + upload logo ke Crabvault; QRIS manual disembunyikan karena diambil dari payment gateway).
- Service: [service.ts](../../src/features/subscription/service.ts) (`downloadTenantInvoicePdf`, `downloadConsoleInvoicePdf`, `formatInvoiceNumber`). Spesifikasi antarmuka: [billing portal](../superpowers/specs/2026-12-31-billing-portal-prototype-alignment-spec.md).
- Hardening backend untuk otorisasi owner dan pencegahan order duplikat dilacak pada SES-193 dan SES-194.

## Changelog
- 2027-01-01: Tambah `OrderDetailSidePanel` reusable di `/billing` dan `/console/subscriptions`; kolom Aksi menampilkan tombol `Detail`; download invoice PDF langsung via blob (`<a download>`), bukan tab baru HTML.
