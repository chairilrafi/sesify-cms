# Spec — Dashboard Superadmin: Kesehatan Platform

Tanggal: 2026-12-29
Status: **Implementasi dan QA user disetujui**
Kaneo: SES-170 (API), SES-171 (CMS); terkait SES-46 (console superadmin)

> Menata `/console/overview` agar superadmin cepat melihat kondisi tenant dan aktivitas booking lintas tenant. Angka analitik dihitung server dari seluruh data; nilai booking tidak disebut sebagai pendapatan Sesify.

## 1. Kondisi saat ini dan tujuan

- CMS mengambil daftar tenant dan booking berpaginasi untuk menghitung sebagian KPI dan distribusi status. Hasil dapat terpotong, sementara satu request gagal membuat seluruh halaman menunggu.
- API `GET /api/console/v1/stats` sudah menyediakan agregasi tenant, booking, tren dan tenant teratas; saat ini ringkasan periode dan ranking memakai `bookings.created_at`, sedangkan tren serta nilai hari ini memakai `slots.start_at`. Angka tersebut tidak selalu dapat dibandingkan.
- Dashboard baru memakai definisi tanggal yang sama untuk KPI periode, tren, distribusi status, dan ranking. Tenant tetap dihitung berdasarkan status saat ini, tidak dipengaruhi filter periode.

## 2. Definisi data yang diusulkan

| Elemen | Definisi |
| --- | --- |
| Periode 7/30/90 hari | Hari kalender WIB termasuk hari ini, dari pukul 00.00 hari pertama sampai waktu saat request, interval `[from, to)` |
| Tenant total/aktif/trial/suspended | Jumlah tenant belum dihapus berdasarkan status saat ini; status lain jika ada tetap masuk total |
| Booking periode | Booking dengan `created_at` dalam periode, semua status; distribusi memakai status **saat ini** |
| Nilai booking periode | Jumlah `bookings.total` dari booking yang dibuat dalam periode dan statusnya saat ini `paid` atau `checked_in`; bukan pendapatan, fee, atau uang diterima Sesify |
| Booking lunas hari ini | Booking dibuat hari ini WIB dan statusnya saat ini `paid` atau `checked_in`; bukan jumlah pembayaran yang terjadi hari ini |
| Tren | Bucket tanggal dibuat WIB; jumlah booking semua status dan nilai booking lunas sesuai definisi di atas; tanggal tanpa data bernilai nol |
| Tenant teratas | Maksimal lima tenant belum dihapus, diurutkan berdasarkan jumlah booking dibuat dalam periode; nilai booking lunas dihitung dengan definisi yang sama. Tenant tanpa booking tidak ditampilkan |
| Booking terbaru | Maksimal enam booking terbaru berdasarkan `created_at` menurun, tidak terikat filter periode; identitas tenant dan status disediakan API, tanpa meminta data pribadi baru |

Status dapat berubah setelah booking dibuat; metrik ini merupakan snapshot status saat ini, bukan laporan akuntansi atau histori pembayaran. Jika diperlukan laporan pembayaran berdasarkan waktu transaksi, itu perlu spesifikasi tersendiri.

## 3. Flow dan relasi data

```mermaid
flowchart TD
    A[Superadmin membuka overview] --> B[Pilih periode 7, 30 atau 90 hari]
    B --> C[API validasi role dan rentang]
    C --> D[Agregasi seluruh tenant dan booking]
    D --> E[KPI, kondisi tenant, tren, status dan tenant teratas]
    A --> F[Ambil booking terbaru secara terpisah]
    F --> G[Baris booking dan tautan ke daftar/detail]
    E --> H{Permintaan gagal?}
    F --> H
    H -- Ya --> I[Tampilkan error dan retry pada bagian terkait]
```

```mermaid
erDiagram
    TENANTS ||--o{ SITES : memiliki
    TENANTS ||--o{ BOOKINGS : menerima
    SITES ||--o{ RESOURCES : memiliki
    RESOURCES ||--o{ SLOTS : menyediakan
    SLOTS ||--o{ BOOKINGS : dijadwalkan
    BOOKINGS {
        uuid id PK
        uuid tenant_id FK
        uuid site_id FK
        uuid slot_id FK
        text status
        integer total
        timestamptz created_at
    }
    TENANTS {
        uuid id PK
        text name
        text status
        timestamptz deleted_at
    }
```

Tidak ada tabel, migrasi, seed, atau perubahan alur transaksi yang diperlukan.

## 4. Kontrak API yang diusulkan

Tambahkan `GET /api/console/v1/stats/overview?days=7|30|90`, khusus JWT superadmin. Endpoint baru menjaga kontrak `/stats` yang sudah ada. Nilai lain menghasilkan `400`; tanpa parameter default `7`. Tanggal dan agregasi mengikuti WIB; envelope standar mengembalikan `data`:

```json
{
  "range": { "from": "2026-12-23T00:00:00+07:00", "to": "2026-12-29T14:00:00+07:00", "timezone": "Asia/Jakarta" },
  "tenants": { "total": 128, "active": 105, "trial": 12, "suspended": 3 },
  "bookings": { "total": 244, "paid_created_today": 42, "status": { "held": 1, "pending": 18, "paid": 190, "checked_in": 20, "cancelled": 8, "no_show": 7 } },
  "booking_value": 24500000,
  "trend": [{ "date": "2026-12-23", "bookings": 12, "booking_value": 1200000 }],
  "top_tenants": [{ "tenant_id": "uuid", "name": "Padel Bali", "bookings": 128, "booking_value": 12000000 }]
}
```

Jumlah status harus sama dengan `bookings.total`, termasuk `held`, `cancelled`, dan `no_show`. Nilai rupiah dikirim sebagai integer. Query agregasi tidak memakai limit atau sampel halaman; ranking saja dibatasi lima. Daftar terbaru memakai `GET /api/console/v1/stats/overview/recent` (superadmin), response `data.items` maksimal enam objek `{id, tenant_id, tenant_name, status, total, created_at}` tanpa PII. Urutan `created_at DESC, id DESC`; tidak dipengaruhi filter periode. Endpoint baru diperlukan karena daftar booking console yang ada diurutkan berdasarkan waktu slot dan tidak menyediakan nama tenant.

## 5. UI CMS

```text
┌────────────────────────────────────────────────────────────────┐
│ Selamat pagi, Admin                         [7 hari][30][90]   │
│ Pantau kondisi platform · WIB                                  │
├───────────────┬───────────────┬────────────────┬───────────────┤
│ Total tenant  │ Tenant trial  │ Booking dibuat │ Nilai booking │
│ 128 · 105 aktif│ 12           │ hari ini · lunas│ 7 hari        │
├───────────────┴───────────────┴────────────────┴───────────────┤
│ Tren nilai booking                   │ Kondisi tenant          │
│                                      │ Aktif / trial / suspend │
├──────────────────────────────────────┼─────────────────────────┤
│ Tenant dengan booking terbanyak      │ Status booking          │
│ Nama · jumlah · nilai booking        │ Semua status · periode  │
├──────────────────────────────────────┴─────────────────────────┤
│ Booking terbaru · tenant · ID · status · nilai  [Lihat semua]  │
└────────────────────────────────────────────────────────────────┘
```

- Pakai komponen shared (`Card`, `StatCard`, chart, `SegmentedControl`, state loading/error) dan token accent; dukung light/dark, mobile dan keyboard.
- Filter hanya memengaruhi data periode; kondisi tenant dan booking terbaru dijelaskan sebagai data saat ini/terbaru.
- Kondisi tenant ditampilkan dengan grafik donat dan legenda; status booking memakai grafik batang horizontal dengan nilai setiap status.
- Tiap sumber mempunyai loading, kosong dan retry sendiri. Jangan mengganti kegagalan API dengan nol atau data sampel seolah total.
- Tautan menuju daftar tenant dan booking yang tersedia; per baris menuju detail hanya jika route dan identitas valid.

## 6. Matriks skenario

| Skenario | Ekspektasi |
| --- | --- |
| Data lintas tenant lebih banyak dari limit daftar | KPI, distribusi, tren dan ranking tetap lengkap |
| Booking dibuat sebelum periode tapi dijadwalkan di dalamnya | Tidak masuk metrik periode; definisi berdasarkan tanggal dibuat |
| Booking dibuat dalam periode dan status berubah kemudian | Masuk bucket tanggal dibuat dengan status saat ini |
| Hari tanpa booking | Bucket tren nol; tidak ada data palsu |
| Tidak ada tenant atau booking | Nol dan empty state jelas; ranking kosong |
| Tenant dihapus atau berstatus di luar tiga kategori | Tenant dihapus tidak dihitung dalam total/ranking; status lain yang masih hidup masuk total |
| Invalid `days` | `400`; tidak melakukan query rentang sewenang-wenang |
| Tengah malam / batas tanggal | Perhitungan WIB, awal inklusif dan akhir eksklusif |
| Nilai booking nol | Tampil `Rp 0`, tidak membuat persentase pertumbuhan palsu |
| Request salah satu bagian gagal | Bagian terkait menampilkan error dan retry; bagian lain tetap tersedia |
| JWT hilang / owner / staff | `401` / `403`; tidak membocorkan data lintas tenant |
| Nama tenant atau identitas opsional tidak tersedia | Placeholder aman; tidak menampilkan PII mentah atau rahasia |
| Banyak booking pada waktu sama | Urutan daftar terbaru stabil dengan tie-break ID |
| Ukuran layar sempit / dark / reduced motion | Konten tetap dapat dibaca dan kontrol dapat dipakai |

## 7. Eksekusi setelah approval

1. Pindahkan SES-170/171 ke In Progress; implementasikan API lebih dahulu dan teruskan kontraknya ke CMS. Tambahkan unit test untuk definisi agregasi, validasi dan otorisasi; gunakan database sementara bila diperlukan.
2. Implementasikan UI dan mock sesuai kontrak; verifikasi typecheck, lint terarah dan unit test relevan tanpa build, restart atau E2E.
3. User memeriksa hasil di dev server. Setelah user menyetujui hasil QA: perbarui dokumentasi modul API/CMS, komentar dan pindahkan task ke In Review, lalu commit lokal perubahan yang diotorisasi. Push hanya atas perintah terpisah; checklist QA milik user.
