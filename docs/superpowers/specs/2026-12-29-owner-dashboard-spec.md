# Spec — Dashboard Owner: Aktivitas Harian dan Statistik

Tanggal: 2026-12-29
Status: **Disetujui untuk implementasi**
Kaneo: SES-158 (API), SES-159 (CMS)

> Dashboard `/overview` memprioritaskan pekerjaan hari ini dan menampilkan statistik yang jelas periodenya. Jumlah aktivitas dihitung di server agar tidak terpotong oleh paginasi daftar booking.

## 1. Struktur dan alur

```mermaid
flowchart TD
    A[Owner membuka overview] --> B[Ambil pengaturan, onboarding, statistik dan aktivitas]
    B --> C[Tampilkan setup jika belum lengkap]
    B --> D[Tampilkan KPI dan jadwal hari ini]
    B --> E[Tampilkan antrean tindakan]
    B --> F[Tampilkan tren dan okupansi]
    D --> G[Klik booking menuju detail]
    E --> G
    B --> H{Sumber gagal?}
    H -- Ya --> I[Tampilkan error pada bagian terkait dan coba lagi]
```

```mermaid
erDiagram
    TENANTS ||--o{ SITES : memiliki
    TENANTS ||--o{ RESOURCES : memiliki
    SITES ||--o{ RESOURCES : menaungi
    RESOURCES ||--o{ SLOTS : menyediakan
    SLOTS ||--o{ BOOKINGS : menerima
```

Tidak ada tabel atau migrasi baru; agregasi menggunakan data yang sudah ada.

## 2. Kontrak API

`GET /api/tenant/v1/bookings/dashboard?site_id=<opsional slug atau UUID>` memakai JWT tenant; staff dibatasi site pada JWT. Envelope standar mengandung `data`:

```json
{
  "timezone": "Asia/Makassar",
  "day_start": "2026-12-29T00:00:00+08:00",
  "day_end": "2026-12-30T00:00:00+08:00",
  "counts": { "today": 12, "today_paid": 8, "pending": 2, "expiring": 1, "checkin": 3 },
  "schedule": [],
  "queue": []
}
```

Booking ringkas memuat `id`, `status`, `customer_name`, `resource_name`, `start_at`, dan `hold_expires_at`. Hitungan adalah total penuh; `schedule` dan `queue` masing-masing maksimal lima item. Hari mengikuti zona waktu tenant, interval awal inklusif dan akhir eksklusif; zona waktu tidak valid menggunakan Asia/Jakarta. Jadwal berisi status selain held/cancelled dan diurutkan berdasarkan waktu. Antrean memprioritaskan held yang belum kedaluwarsa dan tersisa ≤30 menit, kemudian semua pending, lalu paid hari ini untuk check-in. `today` tidak menghitung held/cancelled; `today_paid` meliputi paid dan checked_in; `pending` lintas tanggal. Data kosong menghasilkan array kosong. Akses dibatasi tenant JWT dan site staff; staff tanpa site menerima 403.

Statistik omset, tren dan okupansi menggunakan endpoint stats yang ada. Periodenya ditampilkan; perbandingan tidak ditampilkan ketika periode sebelumnya tidak dapat dibandingkan.

## 3. UI CMS

- Sapaan, identitas bisnis dan akses website; setup dan kesiapan website diringkas ketika belum lengkap.
- KPI omset sesuai rentang, booking hari ini, tindakan dan okupansi; label menunjukkan periode dan definisi yang sesuai data.
- Jadwal hari ini dan antrean tindakan ditempatkan di atas tren dan analitik; setiap booking menuju detail dan tautan daftar lengkap tersedia.
- Tren omset dan okupansi resource/jam tetap tersedia. Tata letak satu kolom di layar kecil, memakai token dan komponen CMS dengan dukungan tema gelap.
- Loading, kosong dan error ditangani per sumber; bagian yang sukses tetap dapat dipakai, bagian gagal menawarkan coba lagi.

## 4. Matriks skenario

| Skenario | Ekspektasi |
| --- | --- |
| Tenant punya booking hari ini | Jumlah lengkap, maksimal lima baris terurut, detail dapat dibuka |
| Lebih dari 200 booking atau lebih dari lima antrean | Jumlah tetap lengkap; daftar terbatas dan tautan ke seluruh booking tersedia |
| Tidak ada booking atau slot | Keadaan kosong jelas; nol tidak ditampilkan sebagai error |
| Hold sudah kedaluwarsa | Tidak dimasukkan antrean hold mendesak |
| Pending di tanggal lain | Tetap masuk jumlah dan antrean pending |
| Tengah malam dan timezone berbeda | Hari mengikuti timezone tenant, batas akhir eksklusif |
| Periode sebelumnya nol atau gagal | Tidak menampilkan persentase pertumbuhan palsu |
| Satu sumber API gagal | Bagian lain tetap tersedia; sumber gagal bisa dimuat ulang |
| Tenant lain / staff site lain | Data tidak bocor di luar cakupan JWT |
| Tanpa JWT atau role tidak berhak | Error otorisasi standar |
| Setup belum lengkap atau baru selesai | Petunjuk relevan muncul hanya saat dibutuhkan |

## 5. Verifikasi

Uji query agregasi, batas tanggal dan isolasi tenant; verifikasi UI dengan data penuh, kosong dan gagal. Jalankan pemeriksaan terarah tanpa build saat dev server berjalan. Perbarui dokumentasi modul dan komentar Kaneo; checklist QA tetap untuk user.
