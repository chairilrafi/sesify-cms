# Modul — Add-ons & sewa alat

Katalog tambahan (sewa raket, bola, paket ekstra) yang bisa dipilih tamu saat
booking. Service: `src/features/addon/service.ts`.

## Route

| Route | Berkas | Role |
| --- | --- | --- |
| `/addons` | `src/app/AddonsPage.tsx` | owner |

Masuk grup Katalog di sidebar (setelah `Resources`).

## Endpoint tenant

| Method | Path | Fungsi |
| --- | --- | --- |
| GET | `/api/tenant/v1/addons?is_active=` | list `{items, total}` |
| POST | `/api/tenant/v1/addons` | buat add-on |
| PUT | `/api/tenant/v1/addons/{id}` | ubah (partial) |
| DELETE | `/api/tenant/v1/addons/{id}` | hapus → `{deleted: true}` |

## Payload

`AddonInput`: `{name, description?, price, unit_label?, image_url?, sort_order?, is_active?}`
(`unit_label` default `"sesi"`, `is_active` default `true`).

Response `TenantAddonView`: `{id, tenant_id, name, description, price,
unit_label, image_url, sort_order, is_active, created_at, updated_at}`.

## Halaman

- Tabel: Nama (+ deskripsi, `Thumbnail` dari `image_url`), Harga (`formatIDR`),
  Satuan, Urutan, Status (`Badge` Aktif/Nonaktif), aksi `HoverActions` Ubah/Hapus.
- Dialog Tambah/Ubah: `Nama`, `Deskripsi`, `Harga (IDR)`, `Satuan`, `Urutan`,
  checkbox `Aktif`, `ImageField` foto opsional folder `"addons"`.
- Hapus lewat `ConfirmDialog`.

## Konsumen publik

`GET /api/public/v1/{tenant}/addons` dan field `addons` di
`GET /api/public/v1/{tenant}/page` dipakai landing/booking widget (repo web);
booking hold menerima `addons: [{addon_id, qty}]` (lihat `module-booking.md`).

## Changelog

- 2026-12-26: modul baru — CRUD add-ons tenant + route `/addons` + menu sidebar + mock handler (`VITE_USE_MOCK`).
# Tampilan koleksi

Katalog menggunakan tabel dan kartu bersama, dengan pencarian, filter status, pilihan grid/list, serta editor melalui baris atau kartu.
Editor menampilkan pratinjau foto berukuran besar dengan aksi ganti dan hapus di bawahnya.

