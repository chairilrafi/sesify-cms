# Modul — Tenant (console)

Kelola tenant lintas platform. Superadmin saja.

## Route

| Route | Berkas | Fungsi |
| --- | --- | --- |
| `/console/tenants` | `src/app/ConsoleTenantsPage.tsx` | daftar tenant dan panel detail untuk pengelolaan |

## Endpoint

| Method | Path | Fungsi |
| --- | --- | --- |
| GET | `/api/console/v1/tenants` | list (filter `status`, `q`) |
| POST | `/api/console/v1/tenants` | buat tenant (auto-seed) |
| PUT | `/api/console/v1/tenants/{id}` | ubah nama/vertical/status/plan (`plan` partial: `trial\|basic\|pro\|business\|enterprise`) |
| POST | `/api/console/v1/tenants/{id}/approve` | trial → active |
| POST | `/api/console/v1/tenants/{id}/suspend` | suspend |
| DELETE | `/api/console/v1/tenants/{id}` | soft delete |
| DELETE | `/api/console/v1/tenants/{id}/hard` | hard delete total (body `{ confirm: <slug> }`) |

Aksi **Hapus permanen** pada panel detail (dialog konfirmasi): user wajib mengetik `tenant.slug`
persis (case-sensitive) sebelum tombol aktif. Body `{ confirm }`; 400 bila confirm salah
("Ketik slug tenant untuk konfirmasi"), 404 bila tenant tidak ada. Semua data tenant
(tenant, site, resource, slot, booking, pembayaran, users) terhapus dan tidak bisa di-undo.

Pemetaan pembayaran tenant ada di modul **settings** (`/console/settings`).

## Kolom list

`name`, `slug`, `vertical`, `plan`, `status`, `site_count`, `resource_count`,
`created_at`.

`plan` tampil sebagai teks (`Trial/Basic/Pro/Business/Enterprise`) dan bisa
diubah di SidePanel "Ubah tenant" lewat `Select` paket (dikirim sebagai
`plan` lowercase di body `PUT` bersama nama/vertical/status).

## Changelog

- 2026-12-27: kolom + editor `plan` tenant (`trial/basic/pro/business/enterprise`) di list & SidePanel ubah.
- 2026-12-27: tambah aksi baris "Hapus permanen" (hard delete) dengan dialog konfirmasi ketik slug tenant.
- 2026-12-17: standarisasi: tabel pakai `Tr`, aksi baris `HoverActions` (Setujui/Suspend/Ubah/Hapus), filter status pindah ke `ListToolbar`.
- 2026-09-19: dokumentasi modul.
