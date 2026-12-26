# Modul — Membership (paket)

Katalog paket kredit dan member pemegangnya. Service:
`src/features/membership/service.ts`.

## Route

| Route | Berkas | Fungsi |
| --- | --- | --- |
| `/packages` | `src/app/PackagesPage.tsx` | tab Katalog + Member + Pembelian Online |

## Endpoint

| Method | Path | Fungsi |
| --- | --- | --- |
| GET/POST | `/api/tenant/v1/packages` | katalog |
| GET/PUT/DELETE | `/api/tenant/v1/packages/{id}` | detail/ubah/hapus |
| GET | `/api/tenant/v1/customer-packages` | member |
| POST | `/api/tenant/v1/customer-packages` | jual paket (WA wajib, `email?` opsional) |
| GET | `/api/tenant/v1/customer-packages/{id}` | detail member |
| POST | `/api/tenant/v1/customer-packages/{id}/adjust` | sesuaikan kredit |
| GET | `/api/tenant/v1/package-purchases?status=` | antrean pembelian paket online (`{items, total}`) |
| POST | `/api/tenant/v1/package-purchases/{id}/approve` | setujui → auto-terbitkan `customer_packages` |
| POST | `/api/tenant/v1/package-purchases/{id}/reject` | tolak, body `{note}` |

## Payload

- Package: `{name, type, description?, credit_total, price, valid_days, is_active, tier_label?, is_popular?, perks?: string[]}` — `perks` selalu `[]` di response bila kosong.
- Sell: `{package_id, name?, wa, email?, note?}` (dialog "Jual paket" punya field opsional `Email member`).
- Adjust: `{delta, note?}` (kredit bertambah/berkurang).
- `PackagePurchase`: `{id, package_id, package_name, credit_total, valid_days, amount, status, buyer_name, buyer_wa, buyer_email, proof_image_url, sender_name, sender_bank, review_note, customer_package_id, created_at, ...}`; status `pending_proof | pending_review | approved | rejected | cancelled`.

Saat booking, kredit member otomatis dikonsumsi (hold) bila WA cocok.

## Tab Pembelian Online

- Label tab menampilkan badge jumlah item status `pending_review` (fetch `package-purchases?status=pending_review`).
- Filter status (`SegmentedControl`): Semua, Menunggu Verifikasi (`pending_review`), Menunggu Bukti (`pending_proof`), Disetujui (`approved`), Ditolak (`rejected`).
- Kolom: Pembeli (`buyer_name`, WA, email), Paket (`package_name`, `${credit_total} kredit · ${valid_days} hari`), Nominal (`formatIDR`), Bukti Bayar (dialog pratinjau `proof_image_url` + nama/bank pengirim), Status badge, aksi `HoverActions` Lihat bukti / Setujui / Tolak.
- Setujui langsung `POST .../approve` → invalidate `package-purchases` + `customer-packages`; Tolak lewat dialog input `note` (wajib).

## Changelog

- 2026-12-26: antrean validasi pembelian paket online (tab Pembelian Online, approve/reject), field opsional `email` pada jual paket manual.
- 2026-12-26: tambah field V2 paket: `tier_label`, `is_popular`, `perks` (textarea 1 baris per poin) di service + form katalog.
- 2026-12-17: tabel pakai `Tr`, aksi ikon `HoverActions` (Ubah/Hapus, Sesuaikan); filter status member pindah ke `ListToolbar`; Select paket memakai `Select` shared.
- 2026-09-19: dokumentasi modul.
