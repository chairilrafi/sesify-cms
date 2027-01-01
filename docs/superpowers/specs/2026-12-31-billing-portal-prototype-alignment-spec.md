# Spec — Penyamaan Billing Portal dengan Prototype Owner

Tanggal: 2026-12-31
Status: **Disetujui; implementasi berjalan**
Kaneo: SES-192 (CMS), terkait SES-190
Prototype: `/Users/chairil/Documents/Chairil/Work/sesify/prototype/cms/sesify_cms_billing_langganan_owner.html`

## 1. Tujuan dan temuan

Samakan pengalaman `/billing/portal` dengan surface portal dalam prototype pada desktop dan mobile: header fullscreen, daftar paket, checkout satu halaman dan tampilan hasil. Gunakan data dan status API yang nyata. Rujukan prototype adalah sumber visual dan urutan komponen, termasuk ilustrasi; state simulasi dan angka demo hanya untuk referensi.

Audit awal:
- `src/app/BillingPortalPage.tsx` sudah memuat paket, promo, order, gateway dan unggah bukti, tetapi masih memakai header stepper, layout kartu, dan state hasil yang berbeda dari prototype.
- **Gap penting:** setelah membuat order gateway, kode saat ini langsung menetapkan `success` meski baru membuka URL pembayaran; ini tidak membuktikan pembayaran selesai. State berhasil hanya boleh muncul setelah status server mengonfirmasi pembayaran/aktivasi.
- Task SES-190 sudah ada dan In Review, dengan cakupan backend, registrasi dan web yang lebih luas. File portal dan service billing saat ini untracked/dirty; perlu audit kepemilikan dan perubahan terbaru agar pekerjaan lain tetap aman.

## 2. Cakupan visual dan interaksi

1. **Header portal:** logo SESIFY, identitas bisnis yang tersedia dari API, dan tombol kembali ke `/billing`, mengikuti ukuran, jarak, warna dan perilaku sticky prototype. Hilangkan stepper yang tidak ada di prototype.
2. **Pilih paket:** strip paket aktif/status/masa berlaku, headline, pemilih bulanan/tahunan, grid empat kartu responsif, kartu unggulan gelap, daftar fitur dan CTA sesuai paket. Harga, fitur, masa berlaku dan ketersediaan berasal dari server; label hemat dihitung dari data harga, tidak memakai angka demo tetap.
3. **Checkout:** judul jenis perubahan dan aksi ganti paket; layout dua kolom dengan siklus, promo, pilihan metode, informasi transfer/unggah bukti atau gateway, serta ringkasan harga di sisi kanan. Di layar kecil susun satu kolom mengikuti prototype. Gunakan komponen shared dan token CMS bila menghasilkan tampilan setara.
4. **Hasil:** tampilan fokus dengan ilustrasi prototype untuk proses/verifikasi, sukses, dijadwalkan dan gagal bila status API benar-benar mendukung. Tampilkan ID, paket, periode, total dan aksi kontekstual hanya bila data ada. Status belum pasti memakai state menunggu dengan tautan ke pembayaran/status, bukan pesan sukses.
5. **Aksesibilitas:** label input dan radiogroup, navigasi keyboard, fokus terlihat, target sentuh, light/dark dan reduced motion. Error/empty memakai state kit CMS; ilustrasi lokal tanpa CDN.

## 3. Kontrak data dan pembayaran

Gunakan API existing yang sudah dipakai `src/features/subscription/service.ts`: katalog paket publik, `GET /api/tenant/v1/billing`, promo preview, pembuatan order dan unggah bukti. Harga akhir dan diskon mengacu pada respons server; UI tidak mengandalkan promo hardcoded prototype. Bank/nomor/QRIS, metode yang tersedia, gateway URL dan tenggat hanya ditampilkan jika berasal dari server.

Audit kontrak API dan status SES-190 sebelum coding. Bila pemilihan kanal gateway, status order, detail invoice atau downgrade terjadwal belum tersedia, tampilkan kemampuan yang benar-benar didukung dan catat task backend terkait di Kaneo; jangan buat nomor VA, status sukses, durasi, janji SLA, atau transaksi demo di produksi. Jika order berhasil dibuat tetapi unggah bukti gagal, pertahankan identitas order dan tawarkan pemulihan yang sesuai API, hindari membuat order ganda.

```mermaid
flowchart TD
    A[Owner buka billing portal] --> B[Ambil paket dan status billing]
    B --> C[Pilih paket dan siklus]
    C --> D[Checkout: promo dan metode tersedia]
    D -->|Manual| E[Unggah bukti sesuai kontrak]
    D -->|Gateway| F[Buat order dan buka URL pembayaran]
    E --> G[Status menunggu verifikasi server]
    F --> H[Status menunggu konfirmasi server]
    H -->|Server konfirmasi paid| I[Hasil sukses]
    H -->|Server lapor gagal / kedaluwarsa| J[Hasil sesuai status]
    E -->|Upload gagal| K[Simpan konteks order dan tawarkan pemulihan aman]
```

```mermaid
erDiagram
    TENANTS ||--o{ SUBSCRIPTIONS : owns
    SUBSCRIPTIONS {
        uuid id PK
        uuid tenant_id FK
        text plan_code
        text billing_cycle
        text payment_method
        text status
        int total_amount
        text gateway_pay_url
        text proof_url
    }
```

Tidak ada migrasi atau perubahan API yang diasumsikan untuk tugas CMS ini; gap backend dicatat terpisah.

## 4. Matriks skenario

| Kasus | Perilaku |
| --- | --- |
| Paket aktif, trial, expired atau belum tersedia | Status dan CTA sesuai data server; tidak mengarang masa berlaku |
| Bulanan/tahunan, ganti paket, promo valid/invalid | Harga dan diskon sesuai kontrak, ringkasan konsisten; perubahan pilihan membatalkan preview promo lama bila perlu |
| Gateway tersedia / tidak tersedia | Aksi sesuai sinyal server; buka URL nyata, tangani popup diblokir dengan link aman |
| Gateway order masih pending | Tampilkan menunggu; **tidak mengklaim pembayaran atau aktivasi berhasil** |
| Status paid / scheduled / gagal / expired | Render hasil hanya berdasarkan status server dan data tersedia |
| Manual tanpa file, file tidak valid atau unggah gagal | Validasi tepat; input terjaga, order yang sudah dibuat tidak digandakan |
| API gagal / timeout / 401 / 403 / 409 / 429 | State sesuai sinyal dan session flow; retry hanya jika aman |
| Double-click, refresh, kembali atau membuka tab baru | Cegah duplikasi; pulihkan status dari server bila kontrak tersedia; jangan ulang mutasi otomatis |
| Read-only/suspended atau role tidak berhak | Aksi mutasi dibatasi sesuai izin dan kebijakan API |
| Tidak ada paket, instruksi bank atau gateway | Empty/error berilustrasi dan alternatif sesuai kondisi nyata |
| Desktop/mobile, light/dark, keyboard dan reduced motion | Visual sesuai prototype, tetap terbaca dan dapat digunakan |

## 5. Eksekusi setelah approval

1. Baca keseluruhan prototype dan audit source serta kontrak SES-190; dokumentasikan bagian yang perlu backend. Lindungi perubahan agent lain yang belum di-commit.
2. Pecah portal ke komponen yang rapi dan samakan tampilan serta interaksi; integrasikan state nyata dengan prioritas mencegah sukses palsu dan order ganda. Tambah unit test bermakna untuk pemetaan status, perhitungan harga dan kegagalan sebagian.
3. Typecheck, lint dan unit test terarah tanpa build/restart/E2E; tidak membuat pembayaran sungguhan. User melakukan QA visual dan flow sendiri.
4. Setelah user approve QA: update dokumentasi modul terkait, komentar dan geser task In Review, commit lokal. Push hanya atas perintah terpisah.
