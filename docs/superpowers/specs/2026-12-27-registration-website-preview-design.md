# Registrasi tenant dengan pratinjau website

Tanggal: 2026-12-27
Status: **Dipause user 2026-12-28; arah UI diganti proposal auth suite prototype (SES-121), QA belum dicentang**
Repo terdampak saat implementasi: `sesify-api`, `sesify-cms`, `sesify-web`
Tracking: project Kaneo **Sesify**, task dan checklist tetap terbuka sampai user melakukan QA sendiri.

## 1. Tujuan dan keputusan percakapan

Owner melihat website direct booking miliknya terbentuk sebelum membuat akun. Registrasi menjadi halaman tersendiri yang lega, dengan tiga langkah ringan dan preview dominan. Setup resource, slot, pembayaran, dan publikasi tetap menjadi onboarding sesudah akun aktif.

User menyetujui arah bisnis → tampilan → akun, meminta spec Superpowers serta task/subtask Kaneo, dan meminta ikon tab browser CMS mengikuti `sesify-web`. User kemudian menyetujui eksekusi langsung tanpa implementation plan, memakai skill ponytail, dan melarang build karena dev server aktif.

Sukses berarti nama usaha, template, warna, dan logo pilihan terlihat pada preview; template dan warna tetap sama setelah verifikasi lintas perangkat; pengguna tidak dipaksa mengisi data operasional untuk mendaftar.

## 2. Kondisi saat ini

- CMS `RegisterPage.tsx`: kode promo → semua data bisnis/akun → cek email. `AuthLayout.tsx` dipakai bersama login dan pemulihan password; panel dekorasi mengambil setengah layar.
- Password registration mengirim email tanpa token; Google langsung mendapat sesi. `/verify-email` melanjutkan ke `/onboarding`.
- Katalog tenant membutuhkan sesi (`GET /api/tenant/v1/templates`). Ada delapan template: `sporty`, `clinical`, `wellness`, `athletic`, `daun-raga`, `korta`, `teduh`, `apex`; trial boleh memilih semua template aktif.
- API membuat tenant, primary site, theme, konten awal, dan owner dalam transaksi `auth.Repository.RegisterOwner`. Tema masih ditentukan dari vertical dengan warna/font default tetap.
- Unggah logo membutuhkan sesi: `POST /api/tenant/v1/settings/logo`, multipart `image`, maksimal 2 MiB. Pengaturan tenant dan `tenant_themes` sama-sama mempunyai `logo_url`; penerapan logo harus konsisten pada keduanya.
- `sesify-web/app/icon.svg` adalah favicon SESIFY. CMS `index.html` belum menautkan favicon. Mark CMS saat ini berbeda dari ikon web.

## 3. Pendekatan

| Pilihan | Dampak | Keputusan |
| --- | --- | --- |
| Rapikan wizard lama | Paling kecil; pengalaman tetap didominasi form | Tidak dipilih dalam diskusi |
| Halaman registrasi khusus + preview + langkah ringan | Website mulai terasa milik pengguna sebelum signup | Arah yang disetujui user |
| Editor website lengkap sebelum signup | Banyak kontrol dan penyimpanan anonim; menambah beban registrasi | Di luar cakupan |

Usulan builder: simpan template/warna melalui transaksi registrasi, bukan menerapkannya hanya dari localStorage setelah verify. Ini menjaga pilihan saat tautan email dibuka pada perangkat lain. Preview menggunakan renderer website yang sama melalui route demo khusus; thumbnail CMS saja tidak cukup mewakili hasil website.

## 4. Alur dan field

```text
Bisnis Anda → Tampilan website → Buat akun
                                    |
                      +-------------+-------------+
                      |                           |
                    Email                       Google
                      |                           |
                Cek email / resend                |
                      |                           |
                   Verify                         |
                      +-------------+-------------+
                                    |
                        Selesaikan logo bila ada
                                    |
                  Onboarding operasional yang sudah ada
```

### Langkah 1 — Bisnis Anda

Judul: **Mulai dari bisnis Anda**. Pengantar: **Beri nama, lalu lihat website Anda terbentuk.**

- Nama usaha, wajib; trim dan ikuti batas validator server, ditampilkan langsung pada preview sebagai teks aman.
- Jenis bisnis, wajib: Padel, Yoga, Pilates / studio, Klinik / dokter, Lainnya.
- Pilihan awal mengikuti query `vertical` yang valid; fallback `padel` seperti sekarang.
- Tidak meminta slug, alamat, cabang, atau detail layanan. URL publik belum dijanjikan sebelum slug resmi tersedia.
- Tombol **Lanjut** memvalidasi langkah ini; Enter berfungsi melalui form.

### Langkah 2 — Tampilan website

Judul: **Pilih suasana bisnis Anda**. Pengantar: **Sesuaikan tampilan awal. Semuanya bisa diubah nanti.**

- Tampilkan maksimal tiga rekomendasi awal dan **Lihat semua template**. Hanya template aktif yang tersedia dari katalog publik.
- Urutan rekomendasi usulan: padel `korta, athletic, sporty`; yoga/pilates `teduh, wellness, daun-raga`; clinic `clinical, wellness`; other mengikuti urutan katalog. Saring terhadap katalog aktif dan deduplikasi; jika kosong gunakan template aktif pertama.
- Saat vertical berubah, rekomendasi ikut berubah. Pilihan eksplisit user tetap dipertahankan selama masih aktif; pilihan otomatis boleh berganti mengikuti rekomendasi.
- Template memberi default warna dan font kanonis. Pilih template baru mereset warna ke default template tersebut. Warna bisa dipilih melalui swatch dan picker HEX enam digit; tidak ada font picker.
- Logo usaha opsional: PNG/JPEG/WebP maksimal 2 MiB, preview lokal, ganti/hapus tersedia. Tanpa logo tampil nama/inisial usaha. SVG tidak diterima pada field logo usaha.
- Tombol **Gunakan tampilan ini** dan **Kembali**. Template rekomendasi sudah dipilih otomatis agar pengguna tidak harus mengeksplorasi semuanya.
- Jika katalog gagal/semua template nonaktif: pesan retry dan **Atur tampilan nanti**; kirim registrasi tanpa `website`. Jangan mengirim ID fallback yang belum dikonfirmasi aktif.

### Langkah 3 — Buat akun

Judul: **Simpan website Anda**. Pengantar: **Buat akun untuk melanjutkan setup dan mulai menerima booking.**

- Google ditampilkan hanya jika konfigurasi tersedia, dengan pemisah ke email/password.
- Email wajib valid untuk jalur password; password minimal 8 karakter sesuai kontrak saat ini, reveal button dan autocomplete tepat.
- Nama pemilik dan WhatsApp tidak wajib di registrasi; dilengkapi melalui pengaturan yang ada. Field API lama tetap diterima untuk kompatibilitas.
- Kode promo berada di disclosure **Punya kode promo?**, tetap menerima query `promo`. Tidak pernah menampilkan password/credential pada review atau preview.
- Pesan **Demo 30 hari gratis · Tanpa kartu kredit** mengikuti promo yang berlaku. Kode kosong menggunakan perilaku default server saat ini. Query `promo=` memakai fallback `DEMO1BULAN` seperti saat ini. Kode custom tetap diteruskan; tidak menjanjikan keberhasilan promo atau tanggal trial sebelum dikonfirmasi server.
- Turnstile berada pada langkah akun; submit menunggu token bila widget dikonfigurasi, gagal submit meminta token baru. Google juga mematuhi aturan Turnstile.
- Tombol **Buat akun** mencegah submit ganda; error inline bisa dibaca screen reader. Email terpakai menawarkan **Masuk**; template yang dinonaktifkan sejak dipilih mengembalikan user ke langkah tampilan tanpa menghapus isian akun dari memori.

### Status cek email dan aktivasi

- Status cek email setelah password signup, bukan langkah form keempat. Tampilkan email tujuan, kirim ulang, spam hint, dan link masuk; jangan membuat akun lagi dari tombol resend.
- Pertahankan penanganan verify invalid/used/already/inactive dan rate limit yang ada. Gunakan expiry server bila tersedia; fallback copy 24 jam sesuai kontrak sekarang.
- Template dan warna sudah tersimpan pada tenant. Verify/login tidak menerapkannya ulang dari draft browser sehingga edit tema berikutnya tidak tertimpa.
- Bila pembuatan akun sukses tetapi pengiriman email gagal, arahkan ke pemulihan verifikasi/resend; retry tidak boleh membuat tenant kedua. Kontrak error ini harus dibedakan server dari kegagalan sebelum transaksi commit.
- Setelah sesi baru aktif, logo lokal yang tertunda bisa diterapkan melalui endpoint tenant; tampilkan ringkasan dengan **Coba lagi** / **Lanjut tanpa logo** bila unggah gagal. Kegagalan logo tidak membatalkan akun.
- Perangkat/browser yang sama memulihkan file dari draft lokal. Bila file tidak ada (perangkat lain, private mode, storage dibersihkan), akun tetap memakai nama/inisial dan onboarding menawarkan unggah logo opsional tanpa menyebut ada file yang berhasil disimpan.

## 5. Struktur halaman dan interaksi

Registrasi memakai layout tersendiri; login/forgot/reset password tidak ikut dirombak.

```text
+------------------------------------------------------------------------+
| [Logo SESIFY]                              Tema CMS    Sudah akun? Masuk |
+------------------------------------------------------------------------+
| 1 Bisnis Anda ------ 2 Tampilan website ------ 3 Buat akun                |
|                                                                        |
| +--------------------------+ +---------------------------------------+ |
| | LANGKAH 2 DARI 3          | | Website Anda          Desktop | Mobile | |
| | Pilih suasana bisnis Anda| +---------------------------------------+ |
| |                          | | [Logo] PADEL KUNINGAN          Booking | |
| | [Korta v] [Athletic]      | |                                       | |
| | [Sporty]                 | |    Website mengikuti pilihan Anda     | |
| | Lihat semua template     | |                                       | |
| |                          | |    [ Lihat jadwal ]                    | |
| | Warna  o o o [+]         | |                                       | |
| | Logo   [Unggah opsional] | |    Section contoh sesuai template      | |
| |                          | |                                       | |
| | Kembali     [Gunakan ->] | +---------------------------------------+ |
| +--------------------------+ Pratinjau · Konten contoh                 |
+------------------------------------------------------------------------+
```

Usulan ukuran: halaman max-width 1440px; desktop kolom form sekitar 400px dan preview fleksibel; pada lebar <1024px menjadi satu kolom dengan preview ringkas yang dapat diperbesar. Uji 1440×900, 1280×800, 768×1024, 390×844, dan 320×568. Form tidak melebar memenuhi layar; halaman boleh scroll vertikal jika perlu.

Label langkah terlihat; langkah sebelumnya dapat dikunjungi, langkah mendatang tidak bisa melewati validasi. Saat pindah langkah fokus ke heading; error fokus ke field terkait. Back/Forward browser mengikuti langkah tanpa menambah route baru, misalnya search `step`; nilai tidak valid dinormalisasi. Refresh hanya memulihkan langkah yang prasyaratnya terpenuhi.

Mobile menempatkan form lebih dahulu, preview dapat dibuka/tutup atau dibesarkan tanpa menutupi CTA. Preview scroll terpisah pada desktop; pada mobile hindari scroll bersarang. Toggle desktop/mobile hanya mengubah viewport preview.

CMS tetap mengikuti `DESIGN.md`, shared primitives, light/dark, focus visible, reduced motion, dan copy Indonesia. Warna website tidak mengubah accent CMS. Status tidak hanya dibedakan dengan warna.

## 6. Kontrak API yang diusulkan

Semua endpoint tetap memakai envelope API yang sudah ada. Bagian ini **kontrak usulan**, belum tersedia.

### Katalog anonim

`GET /api/public/v1/templates` → `{items: PublicTemplate[], total}`. `PublicTemplate` berisi `id, title, description, thumbnail_url, primary_color, font`, urut katalog. Default warna/font harus sama dengan preset renderer web. Hanya template aktif; tidak membuka metadata admin/tenant atau menambah pengelolaan preset pada console.

### Pilihan website saat register

`POST /api/public/v1/auth/register` menerima field opsional tambahan:

```json
{
  "website": {
    "template_id": "korta",
    "primary_color": "#2365CE"
  }
}
```

Server memvalidasi ID aktif dan warna `#RRGGBB`; font diambil dari preset kanonis, bukan input bebas. Template tidak tersedia → 400 dengan domain code `REGISTRATION_TEMPLATE_UNAVAILABLE`; warna salah → 400. Validasi dilakukan sebelum membuat tenant dan dijaga konsisten dengan transaksi insert agar template nonaktif tidak lolos race.

Transaksi registrasi menyimpan template yang sama pada tenant dan default `tenant_themes`, warna/font preset pada theme, serta nama usaha pada konten awal yang relevan. Tidak menyimpan fixture preview, jadwal, harga, review, rating, atau metrik palsu. Tanpa `website`, kontrak lama tetap bekerja; fallback harus deterministik terhadap katalog aktif. Jika tidak ada template aktif, gunakan default lama untuk jalur legacy/deferred dan izinkan owner menggantinya kemudian; UI tidak mengklaim pilihan itu tersedia.

Response sukses tetap kompatibel: password `{verification_sent,email,expires_in_minutes}`, Google `{tokens,user}`. Tambahkan field opsional `registration_context: {tenant_id}` pada kedua response untuk mengikat logo pending ke tenant baru secara pasti; nilainya bukan credential dan tidak memberi akses tenant. CMS mencocokkan dengan `AuthUser.tenant_id` setelah login. Client lama boleh mengabaikan field ini. Tambahkan error domain `REGISTRATION_VERIFICATION_DELIVERY_FAILED` (503) dengan `data: {account_created:true, email, registration_context:{tenant_id}}` hanya bila transaksi sudah commit tetapi email gagal terkirim. CMS menawarkan resend/login, bukan mengulangi create. Error sebelum commit tidak memakai penanda tersebut.

Logo memakai endpoint tenant yang ada setelah login; URL hasil upload diterapkan konsisten ke setting tenant dan default theme. Penentuan sumber logo harus mengikuti hasil renderer aktual; tidak memerlukan endpoint upload anonim. Tambahkan field multipart opsional `expected_logo_url` untuk penerapan logo pending: string kosong berarti user mengharapkan belum ada logo, URL berarti versi yang terakhir dibaca. Server memeriksa kecocokan secara atomik saat memperbarui referensi; beda → 409 `LOGO_CHANGED`, jangan menimpa referensi lama. Client upload lama tanpa field ini tetap kompatibel. Jika logo server sudah ada, tampilkan pilihan server/lokal dan minta tindakan eksplisit **Ganti dengan logo ini**, bukan otomatis menimpa. Setelah konflik, baca ulang lalu tawarkan pilihan lagi; tidak retry overwrite otomatis.

## 7. Preview website yang mewakili hasil

- Route baru di web: `/preview/templates/[templateId]`, hanya ID template yang dikenali; `noindex,nofollow`, tanpa fetch tenant/customer atau mode booking sungguhan.
- Gunakan kembali komponen renderer template yang sudah ada dengan fixture berlabel contoh dan mode preview eksplisit. Link booking, login, pembayaran, navigasi keluar, dan mutasi dinonaktifkan; komponen layout tetap menyerupai website sebenarnya.
- CMS embed iframe dari origin web yang dikonfigurasi (default dev `http://localhost:3112`). Query URL hanya ID template; nama usaha, email, atau logo tidak dimasukkan URL.
- Protokol `postMessage` versi 1: web mengirim `{type:"sesify:preview:ready",version:1}`; CMS membalas `{type:"sesify:preview:update",version:1,payload:{businessName,vertical,primaryColor,logoFile?}}`. `logoFile` adalah `File` opsional maksimal 2 MiB, dipreview memakai object URL dan direvoke saat diganti/unmount. Tidak mengirim password, email, token, atau credential.
- Kedua pihak mengecek `origin` dan `event.source`, memakai `targetOrigin` eksplisit, memvalidasi struktur/ukuran pesan. Origin CMS/web berasal konfigurasi origin deployment, tanpa wildcard. Konfigurasi frame/CSP mengizinkan pasangan origin yang ditentukan.
- Template berasal path; perubahan template memuat ulang frame dan menunggu ready. Nama/warna/logo diupdate dengan debounce ringan; pesan stale tidak menimpa template baru. Placeholder/loading dan retry tersedia; setelah 10 detik tanpa ready tampil fallback thumbnail dengan label **Preview belum tersedia**, registrasi tetap bisa dilanjutkan.
- Preview dan hasil website harus konsisten pada template/font/warna/nama/logo. Konten contoh tidak dianggap siap terbit. Website siap menerima booking hanya setelah onboarding dan publikasi sesuai aturan yang ada; fitur ini tidak mengubah kebijakan akses publik tenant.

## 8. Draft, logo, dan pemulihan

- Draft browser berversi disimpan di IndexedDB dengan expiry 24 jam: nama bisnis, vertical, pilihan template/warna, promo, langkah terakhir, dan File logo opsional. UI tetap bekerja jika storage diblokir; beri pemberitahuan singkat bahwa progress hanya tersedia selama tab terbuka.
- Email boleh tetap di memori/query yang sudah ada, tetapi tidak ditambahkan ke draft persisten. Password, Google credential, access/refresh token, dan Turnstile token tidak disimpan sebagai draft.
- Sebelum signup draft bersifat anonim. Setelah sukses atau error `account_created:true`, kaitkan draft/logo pending dengan `registration_context.tenant_id` dari server (termasuk Google). Setelah login cek kecocokan `AuthUser.tenant_id` sebelum upload; tanpa context tidak boleh auto-apply. Tidak perlu menyimpan email dalam draft persisten. Jangan menerapkan draft pada akun lain atau owner lama yang sekadar membuka `/register`. Baca logo server sebelum apply: bila sudah terisi, minta tindakan eksplisit untuk menggantinya dan gunakan `expected_logo_url` agar logo dari perangkat lain tidak tertimpa diam-diam.
- Selesai tanpa logo, logo sukses diterapkan, atau user memilih lanjut tanpa logo → hapus draft. Jika verifikasi belum selesai, draft bertahan hingga expiry. Error storage tidak memblokir registrasi; jangan menyimpan logo sebagai string base64 di localStorage.
- Website preferences di server tidak bergantung pada draft browser. Retry verify/refresh tidak menimpa tema dan tidak mengunggah logo berulang setelah status selesai.

## 9. Logo SESIFY dan favicon CMS

- Gunakan bentuk mark SESIFY dari web sebagai acuan, termasuk header registrasi. Perubahan mark shared CMS diperiksa pada sidebar dan semua tempat `LogoMark` dipakai; tidak mendesain identitas baru.
- Tambah `sesify-cms/public/icon.svg` yang sama dengan `sesify-web/app/icon.svg` dan `<link rel="icon" type="image/svg+xml" href="/icon.svg">` pada `index.html`.
- Judul tab registrasi **Daftar — SESIFY**, status cek email **Verifikasi email — SESIFY**, halaman dashboard mempertahankan judul yang sesuai setelah navigasi. Ikon tab CMS tetap brand SESIFY, bukan logo tenant.
- Cek favicon pada direct load dan navigasi SPA, light/dark browser; aset SVG brand yang disalin merupakan pengecualian literal warna sesuai aset sumber, bukan token UI baru.

## 10. Batas cakupan dan urutan pengerjaan

Tidak menambah domain picker, billing, cabang/resource/slot di registrasi, editor font/detail section, upload anonim, atau sistem publikasi baru. Tidak mengganti flow suspend/trial/email verification yang sudah ada.

Urutan implementasi setelah persetujuan: API mengunci kontrak dan persistence → CMS serta web mengonsumsi kontrak → integrasi end-to-end → user QA. Implementasi lintas repo mengikuti `AGENTS.md`: agent API dahulu, relay kontrak verbatim, agent CMS/web sesuai domain; verifikasi integrasi oleh main agent.

Dokumentasi modul auth/template/content/onboarding di repo terkait diperbarui saat implementasi. Tidak build dev server, tidak commit/push tanpa perintah. User secara eksplisit meminta langsung eksekusi tanpa implementation plan; breakdown Kaneo menjadi tracking deliverable dan QA user.

## 11. Acceptance checklist — hanya user yang mencentang

Semua item awalnya terbuka. Agent boleh menambahkan bukti pemeriksaan atau memindahkan pekerjaan ke In Review saat implementasi selesai, tetapi tidak mencentang checklist, mengubah ke Done, atau memberi tanda QA selesai di roadmap tanpa perintah user.

- [ ] Tiga langkah ringan; query vertical/email/promo lama tetap berfungsi; back/refresh tidak menghapus pilihan bisnis/tampilan.
- [ ] Nama usaha langsung tampil di preview; rekomendasi sesuai vertical; ganti template/warna/logo sesuai hasil renderer sebenarnya.
- [ ] Delapan ID didukung; katalog hanya aktif; error katalog/preview menyediakan retry dan jalur lanjut.
- [ ] Password/Google signup sukses; Turnstile aktif/disabled/error; submit ganda tercegah; email duplikat dan kegagalan email setelah akun tercipta dapat dipulihkan.
- [ ] Verify pada perangkat yang sama dan berbeda mempertahankan template/warna; verify used/expired/already/inactive serta resend 429 tetap benar.
- [ ] Logo opsional tersimpan setelah login yang cocok; file salah/terlalu besar/unggah gagal/perangkat berbeda/storage diblokir tidak menggagalkan akun.
- [ ] Tidak ada credential di draft/preview; akun lain tidak menerima draft/logo; fixture tidak menjadi konten booking nyata.
- [ ] Layout dan keyboard nyaman pada 1440×900, 1280×800, 768×1024, 390×844, 320×568; light/dark/reduced motion/fokus dan status terbaca.
- [ ] Mark SESIFY dan favicon konsisten dengan web; judul tab sesuai halaman; login/pemulihan password tidak berubah layout.
- [ ] Onboarding resource/slot/pembayaran/publikasi tetap berfungsi; dokumen modul dan bukti pemeriksaan repo tersedia, tanpa build/commit/push otomatis.

## 12. Tracking Kaneo

Parent: **SES-108 — Registrasi tenant dengan preview website dan identitas CMS** (`o4k1wfywgawic1i5iq2xjsos`). Semua task dibuat To Do, tanpa assignee/deadline tambahan dan tanpa centang QA. Implementasi selesai dilaporkan untuk review user; Done hanya sesudah keputusan user.

- **SES-109 — Registrasi tiga langkah yang fokus dan mudah dilanjutkan**
  - SES-112 — Halaman registrasi khusus dengan langkah Bisnis, Tampilan, Akun
  - SES-113 — Progress registrasi pulih tanpa menyimpan credential
  - SES-114 — Signup dan pemulihan verifikasi email tetap nyaman
- **SES-110 — Website pilihan owner terlihat dan tersimpan sejak signup**
  - SES-115 — Template dan warna pilihan tersimpan saat membuat akun
  - SES-116 — Preview template asli mengikuti nama, warna dan logo usaha
  - SES-117 — Logo usaha opsional aman diterapkan setelah aktivasi
- **SES-111 — Identitas tab CMS dan integrasi registrasi siap QA user**
  - SES-118 — Logo SESIFY, favicon dan judul tab CMS konsisten dengan web
  - SES-119 — Registrasi terintegrasi nyaman pada mobile dan kondisi gagal
  - SES-120 — Dokumentasi dan checklist penerimaan siap diperiksa owner
