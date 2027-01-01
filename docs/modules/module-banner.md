# Modul Banner & Pengumuman

- Route owner `/banners` dan superadmin `/console/banners` memakai halaman bersama `BannersPage.tsx` dengan API masing-masing.
- Koleksi memakai `DataTable` dan `ListCard` dengan pencarian judul/subjudul, filter posisi dan status, serta tampilan grid/list. Klik baris atau kartu membuka editor.
- Editor mendukung unggah gambar, posisi, teks, CTA, urutan, dan status. Penghapusan memerlukan konfirmasi.
