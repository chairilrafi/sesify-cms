# Modul — Template (console)

Katalog tema landing lintas tenant. Superadmin saja: kelola judul, deskripsi,
thumbnail, urutan, status aktif, dan paket (`plans`) yang boleh memakai tiap
template. Render tema tetap di `sesify-web`; console hanya metadata.

## Route

| Route | Berkas | Fungsi |
| --- | --- | --- |
| `/console/templates` | `src/app/ConsoleTemplatesPage.tsx` | Grid/list, pencarian dan filter, serta SidePanel edit |
| — | `src/features/template/service.ts` | `listTemplates`, `updateTemplate`, `uploadTemplateThumbnail`, enum `Plan`/`TEMPLATE_PLANS`, `PLAN_LABEL` |

Nav item "Template" di grup superadmin (`src/layout/nav.tsx`, ikon `IconGrid`).

## Endpoint

| Method | Path | Body | Fungsi |
| --- | --- | --- | --- |
| GET | `/api/console/v1/templates` | — | list semua template (termasuk nonaktif), `{ items, total }`, urut `sort_order, id` |
| PUT | `/api/console/v1/templates/{id}` | partial `{ title?, description?, plans?, sort_order?, is_active? }` | ubah metadata |
| POST | `/api/console/v1/templates/{id}/thumbnail` | multipart field `file` (JPG/PNG/WebP, maks 2 MB) | unggah thumbnail; balasan `TemplateConsole` |

`TemplateConsole`: `{ id, title, description, thumbnail_url, thumbnail_is_default,
plans, sort_order, is_active }`. `thumbnail_url` selalu absolut (URL Crabvault
bila custom, SVG default API bila `thumbnail_is_default`).

Catatan akses:
- `plans` dikirim sebagai array **lengkap** (replace), minimal 1 item dari
  `basic | pro | business | enterprise`; `[]` ditolak 400. `trial` tidak
  disimpan di `plans` — plan Trial selalu boleh memakai template aktif.
- `title` non-kosong bila dikirim; `sort_order >= 0`.
- Error API ditampilkan apa adanya (toast untuk simpan, teks field untuk unggah).

## UI

- Kartu: thumbnail `<img>` + badge "Default" (`thumbnail_is_default`), badge
  "Nonaktif" (`!is_active`), judul, deskripsi, badge per plan, `sort_order`,
  `id` (mono), tombol "Ubah".
- SidePanel: judul, deskripsi, 4 checkbox plan, `sort_order` (number), toggle
  `is_active`, `DropArea` unggah thumbnail (validasi 2 MB di klien, langsung
  upload lalu state diperbarui). Simpan kirim semua field editable.
- State: `LoadingState` / `ErrorState` + retry / `EmptyState`.
- Toolbar: `SearchInput` (judul, id, deskripsi) + `FilterDropdown` paket (Basic/Pro/Business/Enterprise) + status (Aktif/Nonaktif) + Reset; hitungan `n / total template`; empty state khusus saat filter tidak cocok.

## Changelog

- 2026-12-27: modul baru — halaman console katalog template + service.
