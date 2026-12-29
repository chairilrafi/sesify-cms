# Modul — Statistik

KPI server-agregat untuk dashboard. Service: `src/features/...` inline `api.get`.

## Route

| Route | Berkas | Role |
| --- | --- | --- |
| `/overview` | `src/app/OwnerOverviewPage.tsx` | owner |
| `/console/overview` | `src/app/ConsoleOverviewPage.tsx` | superadmin |

## Endpoint

| Method | Path | Fungsi |
| --- | --- | --- |
| GET | `/api/tenant/v1/stats` | KPI tenant (`?from=&to=&site_id=&granularity=day\|hour`) |
| GET | `/api/console/v1/stats` | KPI lintas tenant (`?from=&to=`) |
| GET | `/api/console/v1/stats/overview` | Agregasi dashboard superadmin (`?days=7\|30\|90`) |
| GET | `/api/console/v1/stats/overview/recent` | Maksimal enam booking terbaru lintas tenant |
| GET | `/api/tenant/v1/sites` | konteks |
| GET | `/api/tenant/v1/slots` | okupansi per resource (heatmap) |

## Respons tenant

`{range, sites, resources, bookings{total,paid,pending,held,cancelled,
checked_in,no_show}, revenue{total,today}, occupancy{percent,booked,capacity},
trend[]}`.

## Respons console

`{range, tenants{total,trial,active,suspended}, bookings{total,paid_today},
revenue{today,range}, trend[], top_tenants[]}`.

"Hari ini" dihitung WIB (Asia/Jakarta); tren didensifikasi (bucket kosong = 0).

## Dashboard superadmin

`/console/overview` memakai agregasi server lengkap untuk status tenant, status
booking, nilai booking, tren, dan lima tenant teratas. Rentang 7/30/90 hari
berdasarkan `bookings.created_at` dalam WIB, awal inklusif dan akhir eksklusif;
status booking adalah status saat ini. Booking lunas hari ini adalah booking
yang dibuat hari ini dan kini berstatus paid atau checked-in. Nilai booking
menjumlahkan total booking paid/checked-in, bukan pendapatan Sesify atau waktu
terjadinya pembayaran. Tenant yang dihapus tidak dihitung pada tenant atau
ranking. Booking terbaru dimuat terpisah, tanpa filter periode, berdasarkan
waktu dibuat; nama tenant yang sudah dihapus tampil sebagai placeholder.

Kondisi tenant memakai grafik donat dan status booking memakai grafik batang
horizontal. Data agregasi dan booking terbaru memiliki loading, kosong, dan
retry masing-masing. Endpoint khusus console hanya dapat diakses superadmin.

## Changelog

- 2026-12-29: dashboard superadmin memakai agregasi dan daftar booking terbaru dari endpoint console khusus.

- 2026-09-19: dokumentasi modul.
