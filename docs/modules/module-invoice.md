# Modul — Pajak, Service Fee & Invoice

Pengaturan pajak (PPN/PB1), service fee, prefix nomor invoice, daftar invoice
tenant, pratinjau/cetak PDF (A4), ekspor CSV bulanan, dan akses cepat invoice
dari detail booking.

## Route & komponen

| Route / Lokasi | Berkas | Role |
| --- | --- | --- |
| `/invoices` | `src/app/InvoicesPage.tsx` | owner |
| `/payment` (tab Mode & Pengaturan) | `src/app/PaymentPage.tsx` (`TaxInvoiceSettingsCard`) | owner (edit), staff (hanya baca) |
| Panel detail booking | `src/features/bookings/BookingSidePanel.tsx` (tombol **Lihat Invoice**) | owner |
| Dialog pratinjau invoice | `src/features/invoices/InvoicePreviewDialog.tsx` | shared |
| Service API | `src/features/invoices/service.ts` | shared |

## Endpoint tenant

| Method | Path | Fungsi |
| --- | --- | --- |
| GET | `/api/tenant/v1/settings/tax-invoice` | ambil konfigurasi pajak, service fee & prefix invoice |
| PUT | `/api/tenant/v1/settings/tax-invoice` | simpan konfigurasi (owner only; staff menerima `403`) |
| GET | `/api/tenant/v1/invoices` | list invoice + `summary` (`?period=YYYY-MM&status=issued\|void&page=1&limit=20`) |
| GET | `/api/tenant/v1/invoices/{id}/html` | dokumen HTML A4 siap cetak (`text/html; charset=utf-8`) |
| GET | `/api/tenant/v1/invoices/export` | ekspor CSV periode (`?period=YYYY-MM`, `text/csv; charset=utf-8`) |

## Field pengaturan (`TaxInvoiceSettings`)

- `tax_enabled` (bool), `tax_label` (string, maks. 32), `tax_rate` (0..100), `tax_inclusive` (bool)
- `service_fee_enabled` (bool), `service_fee_type` (`"percent"` | `"fixed"`), `service_fee_value` (`>= 0`, `<= 100` jika `percent`)
- `invoice_prefix` (`^[A-Z0-9]{2,8}$`)

## Perilaku UI

- Semua selector (`inclusive`/`exclusive`, `fixed`/`percent`, status filter) memakai `FilterDropdown` non-native.
- Halaman `/invoices` menampilkan 4 `StatCard` ringkasan (`DPP`, `Service Fee`, `Pajak`, `Invoice Terbit` + pill jumlah void), filter periode (`YYYY-MM`), filter status, tombol **Export CSV** (download blob terautentikasi `invoices-YYYY-MM.csv`), dan tabel berpaginasi.
- Aksi **Lihat / Cetak PDF** memuat HTML terautentikasi via `api.get(..., { responseType: "text" })` dan menampilkannya di `InvoicePreviewDialog` (`iframe srcDoc`) dengan tombol **Buka Tab Baru** (blob URL) dan **Cetak / Simpan PDF**.
- Di `BookingSidePanel`, booking berstatus `paid` atau `checked_in` menampilkan tombol **Lihat Invoice** yang mencari invoice berdasarkan `booking_id` lalu membuka `InvoicePreviewDialog`.

## Changelog

- 2026-12-29: implementasi awal modul Invoice & Pajak (Kaneo #175): service API, kartu pengaturan di `/payment`, halaman `/invoices`, dialog pratinjau A4, dan tombol **Lihat Invoice** di `BookingSidePanel`.
