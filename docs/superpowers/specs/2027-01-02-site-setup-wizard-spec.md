# Wizard pembuatan cabang

Status: rancangan implementasi; penyedia pencarian lokasi dan rentang jadwal menunggu pilihan.

## Tujuan dan alur

Pembuatan cabang fullscreen terdiri dari Identitas → Foto → Lokasi → Resource → Jadwal → Periksa → Menyiapkan → Selesai. Field tetap tersimpan saat berpindah langkah; foto boleh dilewati. Cabang baru hanya dinyatakan selesai setelah cabang, resource, dan slot yang diminta berhasil disimpan. Halaman detail tetap menangani perubahan setelah pembuatan.

```mermaid
flowchart TD
  A[Identitas] --> B[Foto opsional]
  B --> C[Alamat, pencarian dan koordinat]
  C --> D[Resource]
  D --> E[Konfigurasi jadwal]
  E --> F[Periksa dan buat]
  F --> G[API validasi dan transaksi setup]
  G -->|Berhasil| H[Ilustrasi sukses dan detail cabang]
  G -->|Validasi gagal| F
  G -->|Hasil tidak pasti| I[Periksa hasil berdasarkan kunci setup]
  I -->|Sudah tersimpan| H
  I -->|Belum tersimpan| F
```

## Kontrak API yang diperlukan

- Gunakan `arrival_guide.lat` dan `arrival_guide.lng` yang sudah disimpan API dan dibaca website sebagai satu-satunya sumber koordinat. Validasi koordinat sebagai pasangan angka terbatas dalam rentang -90..90 dan -180..180 pada create/update tanpa merusak data lama; pertahankan field `arrival_guide` lain saat mengubah pin.
- Endpoint setup khusus owner menerima data cabang, foto, satu atau lebih resource, konfigurasi slot, dan kunci idempotensi. Nama endpoint dan payload final ditetapkan bersama implementasi API. Validasi seluruh input sebelum mutasi dan commit cabang, resource, serta slot dalam satu transaksi database.
- Identitas tenant diambil dari principal yang diautentikasi, tidak dari payload. Pastikan otorisasi owner dan isolasi tenant pada seluruh operasi setup dan pemeriksaan hasil.
- Kunci idempotensi dibatasi ke tenant: pengulangan payload sama mengembalikan hasil sebelumnya; payload berbeda dengan kunci sama ditolak. Respons yang terputus dipulihkan dengan pemeriksaan status, tanpa membuat cabang kedua. Kunci dipertahankan sampai hasil diketahui.
- Usulan kontrak: `POST /api/tenant/v1/site-setups` dengan header `Idempotency-Key` dan body `{ site, resources, schedule }`; hasil memuat `site_id`, ID resource, dan jumlah slot. `GET /api/tenant/v1/site-setups/{key}` memeriksa hasil berdasarkan tenant dan key. Bentuk `schedule` menunggu pilihan rentang yang didukung UI. Identitas payload dan hasil disimpan dalam transaksi yang sama dengan data setup.
- Unggah foto berlangsung sebelum transaksi database melalui storage yang ada. Objek yang sudah terunggah tidak otomatis terhapus jika setup dibatalkan atau gagal; UI tidak menyatakan rollback storage.
- Validasi jarak memerlukan hasil geocoding tepercaya di server. Jika provider tidak tersedia atau akurasinya tidak memadai, jangan mengklaim posisi terverifikasi; tampilkan jalur koreksi dan jelaskan keterbatasan. Ambang jarak, kebijakan override, dan provider belum ditentukan.
- Konfigurasi hari dan waktu harus memakai zona waktu bisnis yang berlaku. Rentang generasi dan perilaku berulang belum ditentukan; jangan menjanjikan slot otomatis selamanya.

```mermaid
erDiagram
  TENANT ||--o{ SITE : owns
  SITE ||--o{ RESOURCE : contains
  RESOURCE ||--o{ SLOT : has
  TENANT ||--o{ SETUP_REQUEST : owns
  SETUP_REQUEST o|--|| SITE : creates
```

## Keadaan dan validasi

- Identitas: nama dan slug wajib, format slug sesuai API, slug duplikat ditangani tanpa kehilangan input.
- Foto: format/ukuran dan jumlah mengikuti komponen unggah; gagal unggah dapat dicoba lagi, tombol final nonaktif selama unggahan berjalan.
- Lokasi: alamat bisa ditulis manual; hasil pencarian memindahkan peta, pin dapat digeser, lat/lng manual disinkronkan dengan pin. Validasi pasangan koordinat dan nilai terhingga di client dan server. Penolakan jarak harus menjelaskan tindakan pemulihan.
- Resource: minimal satu resource valid, dengan nama, tipe, kapasitas, durasi dan harga mengikuti kontrak API; semua resource tervalidasi sebelum transaksi.
- Jadwal: jam awal/akhir, zona waktu, tanggal dan konflik sesuai ketentuan API; tanggal atau rentang tidak valid ditolak sebelum mutasi.
- Kegagalan jaringan, tenant tanpa otorisasi atau suspended, kuota, slug duplikat, jadwal konflik, dan kegagalan database tidak boleh menampilkan sukses. Kesalahan menjaga draft dan memberikan retry yang aman.
- Loading mencerminkan permintaan nyata. Sukses hanya ditampilkan setelah API mengonfirmasi commit. Untuk respons tidak pasti gunakan pengecekan status idempotensi, bukan ulangi POST dengan kunci baru.
- Mendukung keyboard, layar kecil, reduced motion, tema terang/gelap dan kembali ke langkah sebelumnya.

## Batas saat ini

API sudah menyimpan `arrival_guide.lat/lng`, tetapi belum memvalidasi pasangan koordinat atau kecocokannya dengan alamat. Endpoint site/resource/slot terpisah. Generator slot sekarang hanya menerima satu resource, satu tanggal, dan jam bulat; insert slot belum berbagi transaksi dengan pembuatan site/resource. Map iframe saat ini tidak menyediakan koordinat pin ke CMS. Implementasi API dan penyedia peta yang sesuai dibutuhkan sebelum wizard dapat menyatakan setup berhasil.
