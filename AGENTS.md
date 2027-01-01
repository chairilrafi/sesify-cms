# Aturan desain CMS

- Untuk navigasi sekunder dari card ke daftar lengkap, tempatkan tautan teks **Lihat semua** di `Card.Header` dengan gaya `ghost` ukuran `sm`, mengikuti card Booking terbaru. Jangan gunakan tombol penuh atau berbingkai untuk aksi ini. Lihat juga `DESIGN.md`.
- Koleksi grid/list mengikuti halaman Blog: gunakan `Card`, `DataTable`, dan `ListCard` bersama dengan pencarian, filter, toggle tampilan, dan satu aksi Edit di pojok kanan atas kartu.
- Aksi cepat grid muncul saat hover atau fokus keyboard pada perangkat yang mendukung hover; tetap tampil pada perangkat sentuh.
- Checkbox native mengikuti ukuran, warna tema, dan focus ring bersama di `src/styles/globals.css`; jangan menambahkan ukuran atau warna checkbox tersendiri.
- Aksi tombol memakai `Button` atau `buttonClass` dari `src/shared/Button.tsx`; varian primary mengikuti token warna tema. Hindari menimpa warna primary secara lokal.
- Kolom aksi tabel hanya memakai tombol ikon melalui `DataTable`/`ActionIconButton`, dengan label aksesibel dan tooltip yang jelas. Jangan tampilkan teks tombol di kolom aksi; kolom yang berisi data jenis aksi/log tidak termasuk aturan ini.
