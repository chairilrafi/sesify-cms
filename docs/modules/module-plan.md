# Module Plan (Console Superadmin)

Route: `/console/plans` ([ConsolePlansPage.tsx](../../src/app/ConsolePlansPage.tsx))
Service: [service.ts](../../src/features/plan/service.ts)

Mengelola master katalog paket langganan & harga SaaS Sesify yang ditampilkan di halaman pricing `sesify-web`:
- Tambah paket baru (`POST /api/console/v1/plans`) dengan `code` immutable.
- Edit nama, deskripsi, harga bulanan/tahunan (atau mode `Custom`), CTA, urutan tampil, daftar fitur, badge `Populer`, dan status `Aktif`/`Nonaktif` (`PUT /api/console/v1/plans/{code}`).
- Tidak ada tombol hapus (nonaktifkan via `is_active = false`).
- Koleksi menggunakan `DataTable` dan `ListCard` bersama, dengan pencarian, filter status, dan pilihan grid/list.
- Pengaturan harga custom, paket populer, dan status aktif dikelompokkan di SidePanel dengan checkbox tema bersama.

Catatan: halaman `/packages` milik owner tenant adalah paket kredit member (Class Pack/membership), bukan paket langganan SaaS.
