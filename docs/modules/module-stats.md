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
| GET | `/api/tenant/v1/bookings/dashboard` | Hitungan penuh dan maksimal 5 jadwal/antrean owner untuk aktivitas harian |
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

## Dashboard owner

`/overview` mengutamakan jadwal hari ini dan booking yang perlu tindakan,
diikuti tren omset dan okupansi. Pilihan 7/30 hari berlaku pada KPI omset,
okupansi, dan grafik tren; statistik memakai zona WIB sesuai endpoint stats.
Persentase omset membandingkan rentang berdurasi sama pada periode sebelumnya;
indikator disembunyikan bila data pembanding gagal dimuat atau omset sebelumnya nol.
Okupansi resource dan heatmap mencakup tujuh hari kalender termasuk hari ini
dalam zona waktu tenant. Data slot dan resource dimuat terpisah dari KPI.
Sel heatmap dengan slot kosong memakai skala warna bersama kalender dan mengikuti tema terang atau gelap;
sel tanpa slot tetap dibedakan dengan garis putus-putus.
Warna utama grafik dan skala okupansi mengikuti accent CMS yang dipilih.

Jadwal dan antrean memakai `bookings/dashboard`, bukan sampel halaman booking.
Tanggal/jam berdasarkan zona waktu tenant yang dikembalikan API. Jadwal mengecualikan
hold dan booking batal, sedangkan antrean memprioritaskan hold yang belum kedaluwarsa
dan tersisa maksimal 30 menit, pembayaran pending, lalu booking lunas hari ini untuk
check-in. Hitungan tetap penuh walaupun tiap daftar hanya menampilkan lima item;
tautan membuka kalender atau daftar booking lengkap. KPI perlu tindakan menjumlahkan
ketiga kategori antrean. Tombol setup dan website muncul bila masih ada langkah yang
belum lengkap. Setiap kelompok data menampilkan loading atau kesalahan dan tombol
coba lagi secara terpisah; data kosong tidak ditampilkan sebagai kesalahan.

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
- 2026-12-29: dashboard owner diprioritaskan untuk aktivitas harian dan menggunakan endpoint agregasi booking baru.
- 2026-09-19: dokumentasi modul.
