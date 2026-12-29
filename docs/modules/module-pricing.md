# Modul — Harga Dinamis & Peak-Hour

Aturan penyesuaian harga slot otomatis berdasarkan cabang, resource, hari,
rentang jam, tanggal spesial, dan audience (semua / member / guest).
Service: `src/features/pricing/service.ts`.
Form SidePanel: `src/features/pricing/PricingRuleDialog.tsx`.

## Route

| Route | Berkas | Role | Fungsi |
| --- | --- | --- | --- |
| `/pricing-rules` | `src/app/PricingRulesPage.tsx` | owner (CRUD), staff (baca & simulator) | Ringkasan KPI, Simulator Cek Harga, tabel daftar aturan |

## Endpoint

| Method | Path | Akses | Fungsi |
| --- | --- | --- | --- |
| GET | `/api/tenant/v1/pricing-rules` | owner / staff | list aturan (`site_id`, `resource_id`, `active`) |
| POST | `/api/tenant/v1/pricing-rules` | owner | buat aturan |
| PUT | `/api/tenant/v1/pricing-rules/{id}` | owner | ubah aturan |
| DELETE | `/api/tenant/v1/pricing-rules/{id}` | owner | hapus aturan |
| POST | `/api/tenant/v1/pricing-rules/preview` | owner / staff | simulasi harga efektif slot |

## Payload

Aturan (`POST`/`PUT`):

```json
{
  "site_id": "uuid|null",
  "resource_id": "uuid|null",
  "name": "string",
  "badge_label": "string",
  "days_of_week": [0, 1, 2, 3, 4, 5, 6],
  "start_time": "HH:MM|null",
  "end_time": "HH:MM|null",
  "special_date": "YYYY-MM-DD|null",
  "audience": "all|member|guest",
  "adjustment_type": "override|percent_delta|fixed_delta",
  "adjustment_value": 25,
  "priority": 10,
  "active": true
}
```

Preview (`POST /preview`):

```json
{
  "resource_id": "uuid",
  "start_at": "RFC3339",
  "is_member": false
}
```

## UI & Konvensi

- Semua selector cabang, resource, audience, dan tipe penyesuaian memakai `FilterDropdown` (tanpa `<select>` native).
- Hari berlaku memakai pill toggle `Min`..`Sab`.
- Tidak ada warna hex hardcoded; seluruh badge/permukaan/border memakai token `src/styles/tokens.css`.
- Staff hanya melihat daftar aturan & dapat menggunakan Simulator Cek Harga (aksi tambah/ubah/hapus disembunyikan).

## Changelog

- 2026-12-29: implementasi awal modul harga dinamis & peak-hour (Kaneo #176).
