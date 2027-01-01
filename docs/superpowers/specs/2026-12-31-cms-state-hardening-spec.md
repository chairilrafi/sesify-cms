# Spec — Hardening State CMS SESIFY

Tanggal: 2026-12-31
Status: **Disetujui; tahap preview sebelum migrasi**
Kaneo: SES-189 · repo `sesify-cms` · referensi visual SES-146 (`sesify-web`)

## 1. Tujuan dan temuan

Semua halaman CMS memberikan respons yang jelas saat memuat, kosong, gagal, akses ditolak, dan operasi berlangsung. Tampilan mengikuti karakter state kit web: ilustrasi sederhana, copy ringkas, dan satu aksi utama yang relevan; ukuran dan token menyesuaikan CMS.

CMS sudah mempunyai `src/shared/States.tsx` (`LoadingState`, `StatSkeleton`, `EmptyState`, `ErrorState`), `DataTable` dan kelas `shimmer-bg`. Pola masih tersebar di halaman: audit awal menemukan 47 dari 57 file `src/app` menyebut indikator loading/error/empty; jumlah ini hanya pencarian teks, bukan bukti seluruh state telah lengkap. Router saat ini dibuat tanpa `errorComponent`, `notFoundComponent`, atau `pendingComponent` eksplisit. Web memiliki `components/states/StateViews.tsx`, `StatePage`, `StateKit.css`, ilustrasi lokal, dan `docs/web-states.md`.

## 2. Cakupan dan batas

- Audit seluruh route dan bagian data CMS: owner, staff, superadmin, auth/onboarding, termasuk dashboard, detail, form, panel/modal dan tabel/grid. Hasil audit berupa matriks route × state × sumber data; bedakan state yang memang tidak berlaku dan jelaskan alasannya.
- SSOT CMS: kembangkan komponen shared dan token yang ada; gunakan pola visual web sebagai referensi. Ilustrasi/aset lokal web dapat dipakai ulang bila sesuai; jangan bergantung CDN atau mencampur token tema tenant web ke CMS.
- Backend/kontrak baru tidak diasumsikan. Jika sinyal belum tersedia, catat gap dan task API terpisah untuk persetujuan; jangan mengarang status atau countdown.
- Pertahankan session/refresh, izin role, data formulir, filter, aksi bisnis dan pekerjaan agent lain. Tidak ada perubahan proses booking/pembayaran.

## 3. Katalog state dan perilaku

| State | Level dan aturan |
| --- | --- |
| Loading awal halaman | Skeleton mengikuti bentuk halaman (header/KPI/tabel/kartu), tanpa angka atau isi palsu. Shell tetap stabil. |
| Loading bagian / tabel / kartu | Skeleton mengikuti area terkait; beberapa sumber dimuat independen. Tidak mengganti seluruh halaman bila hanya satu sumber menunggu. |
| Refetch / refresh | Data terakhir tetap terlihat bila masih valid, dengan indikator pembaruan kecil; cegah data lama dari filter sebelumnya diberi label filter baru. |
| Empty awal | Pesan sesuai modul + CTA nyata bila role berhak, mis. tambah resource. Tanpa CTA untuk role read-only. |
| Empty hasil filter | Jelaskan filter tidak menghasilkan data dan tawarkan reset filter nyata; bedakan dari belum ada data. |
| Empty kartu / tabel / jadwal | Tampilan ringkas dalam area, menjaga header dan kontrol; tidak menyisipkan dummy. |
| Error network / timeout | Jelaskan koneksi atau permintaan gagal; retry benar-benar refetch bagian terkait. Offline hanya jika transport gagal dan browser mengindikasikan offline. |
| 401 / sesi habis | Pertahankan alur refresh dan login; jangan berikan retry yang melawan interceptor atau menghapus input tanpa alasan. |
| 403 / read-only | Akses ditolak sesuai konteks; tenant suspended hanya jika sinyal eksplisit, tanpa menganggap semua 403 sebagai suspended. |
| 404 | Bedakan route tidak ditemukan dan data detail tidak ada; CTA kembali ke daftar/halaman role yang valid. |
| 429 | Pesan batas permintaan; countdown hanya bila metadata waktu tersedia dan valid. |
| 5xx / error tak dikenal | Pesan umum tanpa stack trace, token, atau PII; retry jika aman. 503 tidak otomatis maintenance tanpa sinyal eksplisit. |
| Error render | Boundary route untuk menjaga shell bila memungkinkan; fallback root bila shell gagal. Retry mereset boundary secara nyata, tanpa loop. |
| Mutasi pending / sukses / gagal | Tombol disabled + indikator saat pending, feedback sukses setelah server sukses, error kontekstual dan form tetap terisi; cegah submit ganda. Hindari retry otomatis untuk operasi non-idempoten. |
| Permission / data parsial | Hanya tampilkan aksi yang sah; satu sumber gagal tidak mengubah sumber lain menjadi nol atau empty. |

## 4. Alur

```mermaid
flowchart TD
    A[User membuka route atau memicu aksi] --> B{Jenis operasi}
    B -->|Query| C[Tampilkan skeleton sesuai area]
    C --> D{Hasil query}
    D -->|Data| E[Tampilkan konten]
    D -->|Kosong| F{Filter aktif?}
    F -->|Ya| G[Empty hasil filter + reset]
    F -->|Tidak| H[Empty awal + aksi sesuai izin]
    D -->|Gagal| I[State error sesuai sinyal + retry aman]
    B -->|Mutasi| J[Pending dan cegah submit ganda]
    J -->|Sukses| K[Feedback dan perbarui data]
    J -->|Gagal| L[Error kontekstual; simpan input]
    A -->|Render gagal| M[Boundary route / fallback root]
```

Tidak ada perubahan tabel atau migrasi. Relasi data tetap mengikuti endpoint modul masing-masing.

## 5. Visual dan aksesibilitas

- Page: komposisi lapang dengan ilustrasi lokal dari kit web bila sesuai dan CTA sesuai role. Card/table: varian compact tetap memakai ilustrasi berukuran kecil yang proporsional, termasuk error dan empty; semua state error dan empty wajib memakai ilustrasi.
- Skeleton berbentuk struktur konten, radius dan warna token CMS; shimmer halus tanpa layout bergeser. `prefers-reduced-motion` menghentikan animasi; tetap terbaca dalam light/dark dan semua accent.
- `aria-busy` pada wilayah yang memuat; status diumumkan seperlunya (`role=status`), error penting `role=alert` tanpa duplikasi. Fokus keyboard jelas; boundary dan dialog mengembalikan fokus secara masuk akal.
- Warna error/akses memakai token semantik, bukan hanya warna sebagai penanda. CTA minimum sesuai ukuran kontrol CMS, responsif pada mobile.

## 6. Penanganan kasus

| Kasus | Hasil |
| --- | --- |
| API sukses berisi data / 0 data | Konten / empty awal yang tepat |
| Pencarian atau filter tidak cocok | Empty filter, reset memulihkan filter |
| Sebagian request gagal | Bagian lain tetap tampil; retry hanya sumber gagal |
| Loading ulang sesudah filter berubah | Tidak ada data lama yang disajikan sebagai hasil filter baru |
| 401 refresh sukses / gagal | Request lanjut / alur login yang ada |
| 403 biasa / suspended eksplisit | Pesan akses / read-only sesuai sinyal |
| 404 route / detail | State dan tautan kembali sesuai konteks |
| 429 tanpa / dengan waktu valid | Pesan umum / countdown sesuai metadata, tanpa angka buatan |
| 500, timeout, offline, error render | Pesan aman dan aksi retry yang benar |
| Mutasi gagal atau submit berulang | Input terjaga; tidak membuat transaksi ganda |
| Empty saat role read-only | Tidak ada CTA mutasi yang tidak diizinkan |
| Reduced motion, keyboard, screen reader, mobile | State terbaca, dapat dinavigasi, dan tidak melompat |

## 7. Eksekusi dan verifikasi setelah approval

1. Siapkan satu halaman preview khusus development berisi semua varian state dengan data dummy; tidak tersedia pada build produksi dan tidak memanggil mutasi nyata. User mengecek ilustrasi, light/dark, accent dan mobile serta menyetujui visual sebelum migrasi semua modul.
2. Inventarisasi semua route/komponen dan susun matriks coverage per modul, termasuk error boundary, sumber data, permission, empty filter, dan mutasi; catat temuan/API gap tanpa mengklaim selesai sebelum diverifikasi.
3. Bangun kit shared dan token, lalu migrasikan semua state yang berlaku per kelompok modul; gunakan DataTable sebagai SSOT untuk tabel/grid. Update unit test bermakna untuk klasifikasi error, retry, state kosong/filter dan mutasi; fixture hanya di test/mock.
4. Verifikasi typecheck, lint, unit test terarah, dan diff tanpa build/restart/E2E. Laporkan error baseline dan coverage yang benar-benar selesai. User mengecek visual langsung.
5. Setelah QA disetujui user, update docs modul terdampak serta panduan state shared, komentar Kaneo, pindahkan task In Review dan commit lokal. Push hanya dengan perintah eksplisit.
