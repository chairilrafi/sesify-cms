# Spec — Audit dan Polish Dashboard & Analytics CMS

Tanggal: 2026-12-31
Status: **Disetujui; implementasi berjalan**
Kaneo: SES-191 · repo `sesify-cms` · terkait SES-159/162/170/171 dan SES-189

## 1. Temuan audit kode

| Prioritas | Temuan | Dampak |
| --- | --- | --- |
| P1 | `src/styles/tokens.css` menetapkan `--chart-1` pada light sebagai campuran 55% accent dan warna tinta. | Warna grafik tidak sama dengan accent yang dipilih. |
| P1 | `AnalyticsPage.tsx` menetapkan `trendSeries.color` langsung ke `--color-tealAccent` untuk okupansi dan `--status-ok-fg` untuk omset. | Grafik Tren Harian mengabaikan pilihan accent. |
| P2 | `StatCard` menggunakan pill padat, bahkan untuk informasi sekunder seperti `WIB`, `saat ini`, dan `lihat antrean`. | Informasi sekunder bersaing dengan nilai KPI. |
| P2 | `BookingList` dashboard owner menempatkan tombol selebar kartu di footer. | Dua aksi navigasi tampak terlalu dominan. |
| P2 | `LineChart` memakai teks/grid token light langsung dan tooltip lewat `onMouseEnter`; label SVG hanya `Grafik garis`. | Dark mode berpotensi kurang kontras dan detail tooltip tidak tersedia setara bagi keyboard/screen reader. |
| P2 | Label dan nilai `StatCard` memakai `truncate`. | Nama KPI atau nominal panjang berpotensi terpotong pada kartu sempit. |

Audit ini berdasarkan kode; kontras aktual, susunan visual mobile, dan perilaku keyboard pada browser belum diukur. Detector Impeccable pada tiga file halaman tidak melaporkan temuan otomatis; temuan di atas diverifikasi manual di kode.

## 2. Cakupan

- Halaman `/overview`, `/console/overview`, `/analytics` dan komponen shared yang dipakai ketiganya: `StatCard`, `LineChart`, `Sparkline`, `BarChart`/`DonutChart` bila terkait. Perubahan shared harus kompatibel dengan pemanggil lain.
- Pertahankan angka, definisi statistik, query, rentang, role, status loading/error/empty dan alur bisnis. Tidak ada endpoint atau migrasi database baru.
- Perubahan state kit yang sedang dikerjakan pada SES-189 harus dipertahankan; jangan menimpa pekerjaan lain.

## 3. Usulan desain

### Statistik
- Jadikan keterangan biasa (mis. `WIB`, `saat ini`, `lunas`) teks kecil netral, bukan badge padat. Perubahan persentase memakai warna semantik lembut serta tanda `+`/`−`, tanpa membuat semua KPI tampak seperti alert.
- Nilai dan label tetap terbaca pada layar kecil: beri ruang/wrap yang wajar, tampilkan nilai penuh tanpa mengandalkan tooltip. Pertahankan makna positif/negatif dan tidak menampilkan perbandingan jika tidak tersedia.

### Warna grafik
- Garis utama dan batang utama memakai accent pilihan **secara persis** (`var(--accent)`), tanpa campuran gelap; kedua mode Tren Harian memakai sumber warna yang sama. Gradien area boleh transparan, tetapi tidak mengubah warna garis.
- Warna status booking tetap semantik dan kategori seri tetap dapat dibedakan. Jangan menyamakan status sukses/error dengan accent.
- Gunakan token axis/grid yang mengikuti light/dark. Uji kontras garis terhadap latar untuk semua pilihan accent; jika accent terang kurang kontras, tampilkan garis pendamping netral atau penanda dengan kontras cukup tanpa mengganti warna garis utama. Catat pengukuran; jangan mengklaim semua kombinasi lulus tanpa pemeriksaan.

### Aksi kartu owner
- Pindahkan `Lihat jadwal` dan `Lihat semua booking` ke pojok kanan header kartu masing-masing sebagai link teks + ikon panah, memakai `buttonClass`/ikon shared varian ghost. Tidak ada footer tombol penuh.
- Tetap terlihat dan mudah ditekan pada mobile, memiliki nama aksesibel, focus terlihat dan tujuan route yang sama. Header boleh wrap bila ruang sempit.

### Aksesibilitas grafik
- Pertahankan tooltip pointer dan sediakan alternatif keyboard/screen reader untuk membaca label dan nilai, misalnya ringkasan atau tabel data yang dapat diakses; jangan bergantung warna saja.
- Ikuti reduced motion, loading/empty/error shared, dan accent aktif pada light/dark.

```text
┌──────────────────────────────────────┐
│ Jadwal hari ini          Lihat jadwal ↗ │
│ 09.00 · Lapangan A · Andi    Lunas  │
│ 10.30 · Lapangan B · Rina    Lunas  │
└──────────────────────────────────────┘
```

## 4. Alur

```mermaid
flowchart TD
    A[Owner / superadmin membuka dashboard atau analytics] --> B[Pilih accent dan light / dark]
    B --> C[Token accent digunakan garis utama dan grafik]
    C --> D[Statistik tampil dengan keterangan lembut]
    D --> E[User membaca grafik lewat pointer atau keyboard]
    D --> F[Link header menuju jadwal atau daftar booking]
```

Tidak ada perubahan relasi tabel atau skema data.

## 5. Kasus dan verifikasi

| Kasus | Ekspektasi |
| --- | --- |
| Ganti keenam accent, light/dark | Garis utama berubah persis mengikuti accent; semantik status tetap jelas |
| Tren Harian okupansi / omset | Keduanya mengikuti token grafik; tidak tertahan mint |
| Accent terang pada latar terang | Garis tetap terlihat melalui solusi pendamping yang diuji kontras |
| Nilai KPI panjang / viewport sempit | Label, nilai dan aksi tidak terpotong atau saling menutupi |
| Statistik kosong / gagal / loading | State shared tetap benar; tidak muncul angka palsu |
| Persentase turun / data pembanding nol | Tanda dan warna benar; tanpa persentase palsu |
| Keyboard / screen reader | Aksi bernama jelas, focus terlihat, data grafik dapat dibaca tanpa hover |
| Reduced motion | Tidak bergantung animasi untuk memahami data |
| Role dan navigasi | Link tetap menuju `/calendar` dan `/bookings`, guard role tetap berlaku |

Sesudah approval: periksa dependensi komponen dan perubahan yang sedang berjalan; implementasi selektif, unit test relevan untuk logika data, typecheck dan lint tanpa build/restart/E2E. User memeriksa visual; setelah QA disetujui, update dokumentasi modul/desain, Kaneo In Review dan commit lokal. Push hanya dengan perintah terpisah.
