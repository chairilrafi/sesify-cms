# Modul — Konten & tema

Kartu kesiapan website di sidebar owner hanya muncul saat konten belum lengkap dan dapat ditutup; pilihan tersimpan di perangkat. Badge navigasi konten tetap tersedia.

Editor konten landing per section + tema tenant. Owner.

## Route

| Route | Berkas | Fungsi |
| --- | --- | --- |
| `/content` | `src/app/ContentThemePage.tsx` | Tab `Konten section`, `Section Lanjutan`, dan `Tema & SEO` (global/site) |
| — | `src/features/content/AdvancedSectionEditors.tsx` | Editor modular untuk 5 section opsional |
| — | `src/features/content/model.ts` | Tipe, parser, serializer, dan validasi longgar untuk 12 section |
| — | `src/features/content/service.ts` | Fetch/save tema & seluruh section beserta flag `enabled` |

## Endpoint

| Method | Path | Fungsi |
| --- | --- | --- |
| GET | `/api/tenant/v1/theme` | tema (`?site_id=`) |
| PUT | `/api/tenant/v1/theme` | ubah tema |
| GET | `/api/tenant/v1/content` | semua section (`?site_id=`) |
| GET | `/api/tenant/v1/templates` | katalog template + `allowed` per plan tenant (`{ items, total }`) |
| PUT | `/api/tenant/v1/content` | ubah satu section (`{ section, data, enabled }`) |
| GET | `/api/tenant/v1/sites` | pilihan site |

## Tema & preset

- Picker template membaca katalog dari `GET /api/tenant/v1/templates` (service
  `listTenantTemplates()`). `title`, `description`, `thumbnail_url`, urutan,
  `plans`, `is_active`, dan `allowed` datang dari API; `TEMPLATE_PRESET` lokal
  hanya untuk warna/font preview + label fallback (dipakai juga bila katalog
  gagal dimuat).
- Thumbnail kartu memakai `<img src={item.thumbnail_url}>`, fallback ke
  `TemplateMiniHero` (preset) bila URL kosong/gagal dimuat.
- `allowed=false` → kartu terkunci (`disabled`, `aria-disabled`, grayscale +
  overlay "Tersedia di paket {Basic, Pro, …}"); tidak memanggil `onTemplate`.
  Template terpasang tetap "Dipakai" dan bisa dipertahankan (grandfather).
- `PUT /api/tenant/v1/theme` gagal 403 → banner + toast "Template tidak
  tersedia untuk paket Anda." lalu katalog di-invalidate.

- Theme: `{ template_id, primary_color, font, logo_url }`.
- `template_id` registry (8 nilai valid, sinkron `sesify-api`): `sporty | clinical | wellness | athletic | daun-raga | korta | teduh | apex`.
- Pilihan font (sinkron dengan `sesify-web`): `Plus Jakarta Sans`, `Lora`, `Playfair Display`, `Manrope`, `Inter`, `Outfit`, `Space Grotesk`, `Barlow Condensed`, `JetBrains Mono`.
- Preset template:
  - `athletic` — Athletic (Kinetra): `#F25C19`, `Plus Jakarta Sans`, Padel/sport club, full-width energik
  - `daun-raga` — Daun & Raga: `#D87D52`, `Outfit`, Spa/recovery/wellness, botanikal sage hangat
  - `korta` — Korta Club: `#2365CE`, `Space Grotesk`, Padel/tennis/court, kontras court blue & lime
  - `teduh` — Teduh Studio: `#1E4D2B`, `Plus Jakarta Sans`, Yoga/reformer pilates, editorial tenang & mint
  - `apex` — Apex Obsidian: `#D4FF00`, `Barlow Condensed`, multi-sport/gym/lab, dark brutalist neon
  - `sporty`: `#16A34A`, `Plus Jakarta Sans`
  - `wellness`: `#7D8F73`, `Lora`
  - `clinical`: `#0EA5E9`, `Manrope`

## Section konten (12 section)

Section inti (tab **Konten section** & **Tema & SEO**):

- `hero`: `{ eyebrow?, title, subtitle, cta_text?, wa_label?, hero_art?, highlight_text?, secondary_cta_text?, badges?: string[], marquee?: string[], live_badge?, live_summary?, metrics?: [{ value, label, highlight? }] }` — `metrics`, `live_badge`, `live_summary` dipertahankan apa adanya saat re-save
- `harga`: `{ mata_uang?, per_jam?, unit_label?, split_capacity?, duration_min?, hold_minutes?, payment_note? }`
- `jadwal`: `{ days: { mon..sun: { open, close, closed } } }`
- `fasilitas`: `{ items: [{ judul, deskripsi?, ikon?, category_tag?, image?, specs?: string[] }] }`
- `galeri`: `{ photos: [{ src, alt }] }`
- `faq`: `{ items: [{ q, a }] }`
- `seo`: `{ title, desc, description, vertical? }` (`padel` | `yoga` | `pilates` | `clinic` | `other`)

Section opsional (tab **Section Lanjutan**, masing-masing punya toggle `enabled` & mendukung daftar kosong `[]`):

- `instruktur`: `{ note?, items: [{ nama, peran, bio, foto_url?, urutan?, credential?, branch_slug?, linked_category?, highlight_stat?, rating? (0..5), cta_text? }] }`
- `kelas`: `{ note?, items: [{ nama, durasi_menit, level, deskripsi, intensitas (1..5), harga (>=0), unggulan?, category?, unit_label?, capacity_label?, linked_schedule_category?, image?, meta?, intake? }] }` — `meta` & `intake` dipertahankan saat re-save
- `testimoni`: `{ rating_avg? (0..5), rating_count? (>=0), items: [{ kutipan, nama, inisial?, bergabung_sejak?, cabang?, jumlah_sesi?, rating? (1..5), category_badge?, stat_badge?, tenure? }] }` — tiga field V2 terakhir dipertahankan saat re-save
- `kebijakan`: `{ items: [{ nomor?, judul, isi }] }`
- `panduan_pemula`: `{ eyebrow?, judul?, langkah: [{ nomor?, judul, deskripsi }], keamanan?: string[] }`

Validasi bersifat longgar agar tenant minimal tidak diblokir saat menyimpan; hanya item malformed (mis. kehilangan `judul`/`nama`/`kutipan`/`src`/`q`/`a` atau angka di luar rentang) yang ditolak.

Section tanpa `site_id` berlaku sebagai default tenant; penulisan dengan `site_id` menimpa khusus site tersebut.

## Changelog

- 2026-12-27: picker template dari katalog API `GET /api/tenant/v1/templates` (judul, deskripsi, thumbnail, urutan, `allowed`); lock plan (`allowed=false` terkunci + badge paket); pesan 403 `PUT /theme`.
- 2026-12-26: registry 8 `template_id` + 5 preset tema V2 (`athletic`, `daun-raga`, `korta`, `teduh`, `apex`), font baru `Outfit`/`Space Grotesk`/`Barlow Condensed`/`JetBrains Mono`, editor konten kanonis V2 (hero `highlight_text`/`secondary_cta_text`/`badges`/`marquee`, fasilitas `category_tag`/`image`/`specs`, kelas `category`/`unit_label`/`capacity_label`/`linked_schedule_category`/`image`, instruktur `credential`/`branch_slug`/`linked_category`/`highlight_stat`/`rating`/`cta_text`) dan preservasi field seed V2 (`metrics`, `live_badge`, `live_summary`, `meta`, `intake`, `category_badge`, `stat_badge`, `tenure`).
- 2026-12-22: sinkron font & preset template (`sporty`/`wellness`/`clinical`), tambah field opsional (`hero.eyebrow`/`cta_text`/`wa_label`, `harga.*`, `seo.vertical`), longgarkan validasi, tambah tab `Section Lanjutan` untuk `instruktur`, `kelas`, `testimoni`, `kebijakan`, `panduan_pemula` beserta toggle `enabled`.
- 2026-09-19: dokumentasi modul.
