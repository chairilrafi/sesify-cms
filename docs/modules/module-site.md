# Modul — Site (cabang)

Kelola cabang tenant. Owner. Satu tenant bisa punya banyak cabang; tiap
cabang punya jadwal, resource, dan halaman publik sendiri.

## Route

| Route | Berkas | Fungsi |
| --- | --- | --- |
| `/sites` | `src/app/SitesPage.tsx` | list cabang (grid/list) + tombol tambah |
| `/sites/$id` | `src/app/SiteDetailPage.tsx` | detail cabang: ringkasan, resource, dan booking |
| `/sites/new` | `src/app/SiteFormPage.tsx` | form tambah cabang |
| `/sites/$id/edit` | `src/app/router.tsx` | mengarahkan ke detail dengan editor identitas terbuka |

## UI

- Toolbar `ListToolbar`: `SearchInput` (nama/slug/kota/alamat) +
  `SegmentedControl` filter status (`Semua n`/`Aktif n`/`Nonaktif n`/
  `Pending n`) + `ViewToggle` (grid default / list).
- Status tampil dihitung di CMS (tanpa kolom baru di API/DB):
  `status === "disabled"` → Nonaktif (menang atas pending); selain itu, bila
  onboarding belum lengkap (`fetchOnboardingStatus`: checklist `resource &&
  slot && payment`) → Pending; selain itu → Aktif. Bila onboarding belum
  termuat/gagal, tidak dianggap pending (ikut `status` tersimpan).
- Grid: `MediaCard` + `Thumbnail`. Thumbnail = gradasi token SESIFY + inisial
  (deterministik dari nama); `src` yang gagal dimuat jatuh ke gradasi, tanpa
  sumber tampil ikon bangunan. Badge kartu: status (Aktif=ok, Nonaktif=danger,
  Pending=warn) + `Utama` bila primary dalam satu baris gap-1.
- List: `Table` (kolom Cabang/Slug/Kota/Alamat/Status/Aksi) dengan thumbnail
  `sm`. Kolom Status berisi `Badge` status + `Utama` bila primary.
- Aksi per baris/kartu hanya **Ubah**; klik baris atau kartu membuka detail.
  Pada perangkat hover, aksi grid muncul saat hover atau fokus keyboard; pada
  perangkat sentuh tetap terlihat. Pratinjau publik tersedia di detail.
- Empty state dibedakan: belum ada cabang vs filter tidak menghasilkan.

Detail cabang memakai tab **Ringkasan**, **Resource**, dan **Booking**. Ringkasan
memuat statistik operasional serta card Identitas, Lokasi & kontak, dan Foto yang
bisa diedit langsung. Setiap card disimpan terpisah menggunakan PUT parsial;
data pada bagian yang sama diperiksa terhadap versi terbaru sebelum menyimpan.
Tombol Ubah, Batal, dan Simpan berada di header card; field memakai susunan
yang sama dalam mode lihat dan edit. Peta menampilkan perkiraan dari alamat dan kota.
Tautan publik, slug, dan ID tersedia pada Identitas.
Tab resource menyediakan editor resource; tab booking menampilkan booking terbaru.
Tautan **Semua booking** membuka daftar seluruh cabang. Breadcrumb nama cabang
menyediakan navigasi kembali ke daftar cabang.

## Form halaman

Form tambah menggunakan susunan card dan field yang sama dengan detail. Tombol
**Buat cabang** menyimpan semua bagian sekaligus dan membuka detail cabang baru.
Breadcrumb topbar menampilkan `Cabang › Create`, dan `Cabang` bisa diklik untuk
kembali ke list.
Kartu per bagian:

- **Identitas** — Nama, Slug (prefix `sesify.id/`), Status (`SegmentedControl`
  Aktif/Nonaktif, ariaLabel "Status cabang"; default `active` saat tambah).
- **Lokasi** — Kota, Telepon, Alamat, dan kotak peta Google
  (`?q=<alamat, kota>&output=embed`, tanpa API key). Bila alamat/kota kosong,
  tampil placeholder. Ada tautan "Buka di Maps".
- **Foto** — `ImageListField` dengan `max={10}`. Foto pertama = sampul. Hanya
  lewat unggahan (`uploadTenantImage`); baris tanpa URL dibuang saat simpan.
  Penghitung `n/10` di header kartu.

Batal/Buat cabang berada di header. Sukses → toast + invalidate `["sites"]` +
buka detail cabang baru. Tidak ada `GET /sites/{id}` di API; detail memuat daftar cabang.

## Endpoint

| Method | Path | Fungsi |
| --- | --- | --- |
| GET | `/api/tenant/v1/sites` | list cabang |
| POST | `/api/tenant/v1/sites` | buat cabang |
| PUT | `/api/tenant/v1/sites/{id}` | ubah |
| DELETE | `/api/tenant/v1/sites/{id}` | hapus lunak (tidak dipakai UI) |

## Payload

POST memakai `{slug, name, city?, address?, phone?, status, photos?}`; PUT
menerima field yang diubah saja. `status` =
`"active" | "disabled"` (enum; `"pending"` tidak disimpan BE — default
`"active"` saat create, PUT memakai COALESCE sehingga kirim = ubah, tidak
kirim/null = tetap). `photos` = `[{src, alt}]`, maks 10 (validasi server),
selalu array di response; foto pertama = sampul.

## Pratinjau

`fetchTenantSlug` (`features/content/service`) + `publicSiteUrl(tenantSlug,
siteSlug)` (`lib/public-site`). Dev butuh `VITE_PUBLIC_SITE_URL` (mis.
`http://localhost:3112`).

## Changelog

- 2026-12-17: list pakai `Tr`; kartu **Ringkasan** (nama, slug, status, jumlah foto) di aside form setara BookingFormPage.
- 2026-12-16: field `status` (`active`/`disabled`) di list, payload, dan form
  (SegmentedControl Aktif/Nonaktif di kartu Identitas); filter utama/cabang
  diganti tab status Semua/Aktif/Nonaktif/Pending (pending dihitung dari
  onboarding, nonaktif menang); badge status di kolom Status & kartu grid.

- 2026-12-16: form tambah/ubah jadi halaman (`/sites/new`, `/sites/$id/edit`)
  dengan section identitas/lokasi/foto, kotak peta, galeri maks 10 foto, dan
  kartu Tips di samping (breadcrumb dari topbar).
- 2026-12-16: redesign list — toolbar cari/filter, toggle grid/list, thumbnail,
  aksi hover Ubah/Pratinjau, empty state filter.
- 2026-09-19: dokumentasi modul.
