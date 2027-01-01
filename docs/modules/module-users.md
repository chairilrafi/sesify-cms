# Modul — Users & tim

Manajemen user tenant (owner) + CRUD user lintas tenant (superadmin).

## Route

| Route | Berkas | Role |
| --- | --- | --- |
| `/users` | `src/app/UsersPage.tsx` | owner |
| `/console/users` | `src/app/ConsoleUsersPage.tsx` | superadmin (CRUD + avatar) |

## Endpoint

| Method | Path | Fungsi |
| --- | --- | --- |
| GET | `/api/tenant/v1/users` | list user tenant |
| POST | `/api/tenant/v1/users` | buat user |
| PUT | `/api/tenant/v1/users/{id}` | ubah |
| POST | `/api/tenant/v1/users/{id}/reset-password` | reset password |
| DELETE | `/api/tenant/v1/users/{id}` | hapus |
| GET | `/api/tenant/v1/sites` | pilihan site |
| GET | `/api/console/v1/users` | list lintas tenant (`tenant_id`, `role`, `q`, `page`, `limit`, `offset`) |
| POST | `/api/console/v1/users` | buat user lintas tenant |
| PUT | `/api/console/v1/users/{id}` | ubah user (`""` untuk kosongkan `tenant_id`/`site_id`/`avatar_url`) |
| POST | `/api/console/v1/users/avatar` | unggah avatar (`multipart/form-data`, field `file`, PNG/JPG/WebP maks 2 MB) |
| DELETE | `/api/console/v1/users/{id}` | soft delete user (ditolak bila menghapus akun sendiri) |

## Payload & UI Console

- Service: `src/features/console-users/service.ts`
- Panel detail/form: `src/features/console-users/ConsoleUserSidePanel.tsx` & `ConsoleUserAvatarSection.tsx`
- Avatar memakai `Avatar` (theme-blended fallback) dan unggah memakai `DropArea` dari `ImageDropzone` (tanpa input URL).
- Selector role, tenant, dan status memakai `FilterDropdown` (tanpa `<select>` native).
- `owner` dan `staff` wajib memiliki `tenant_id`; `superadmin` dan `customer` opsional.
- Badge role: `superadmin` (`danger`), `owner` (`info`), `staff` (`warn`), `customer` (`neutral`).
- Badge status: `Aktif` (`ok`), `Nonaktif` (`neutral`).

## Changelog

- 2027-01-01: (SES-199) console users mendukung CRUD penuh via SidePanel, unggah/hapus avatar via Crabvault (`POST /api/console/v1/users/avatar`, maks 2 MB), klik baris untuk edit, proteksi hapus akun sendiri, serta warna badge role/status yang terbedakan.
- 2026-12-17: tabel pakai `Tr`, aksi baris ikon `HoverActions` (Ubah/Reset password/Hapus); console: search + filter role/tenant pindah ke `ListToolbar`.
- 2026-09-19: dokumentasi modul.
