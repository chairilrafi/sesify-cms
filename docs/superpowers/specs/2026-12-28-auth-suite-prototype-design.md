# Auth CMS mengikuti prototype user

Tanggal: 2026-12-28
Status: **In Review — scope FE dan API yang disetujui telah diintegrasikan; QA akhir oleh user**
Tracking: **SES-121** — Auth CMS mengikuti prototype
Acuan visual/flow: [`prototype/sesify_cms_auth_prototype.html`](../../../prototype/sesify_cms_auth_prototype.html)
Acuan kontrak produksi: [Auth security dan promo registrasi](../../../../sesify-api/docs/superpowers/specs/2026-12-28-auth-security-promotions-design.md)

## Batas pekerjaan yang diminta

User menghentikan arah UI registrasi tiga langkah dan memberi prototype auth baru. User kemudian menyetujui slicing seluruh FE auth dengan Google sebagai satu-satunya SSO. Scope lanjutan yang disetujui pada spec kontrak di atas mencakup reset OTP email, TOTP login dan keamanan akun, serta promo registrasi FOUNDING3. CMS telah diintegrasikan dengan kontrak produksi tersebut. Task yang dikerjakan di-assign ke **Codex**; checklist QA tetap user yang mencentang.

Setiap task memiliki label repo existing Kaneo `area:api`, `area:cms`, atau `area:web`; task lintas repo boleh memiliki beberapa label. Semua task yang dikerjakan Codex, termasuk pekerjaan registrasi sebelumnya, sudah diberi assignee Codex dan label repo.

Skill caveman, design, Superpowers dan ponytail tetap digunakan. User meminta tidak membuat implementation plan dan tidak build karena dev server aktif. Tidak commit/push; checklist dan status Done hanya diputuskan user.

Prototype sudah dibaca dan ditelusuri melalui Chromium/Playwright lokal: empat langkah register, preview modal, login, 2FA, forgot email/OTP, dan tampilan mobile. Membuka demo prototype tidak membuat akun atau mengirim OTP sungguhan.

## Arah yang ditawarkan

**Gunakan prototype sebagai sumber kebenaran visual auth.** Pindahkan struktur, proporsi, typography, kartu, field, warna, spacing, backdrop, stepper, footer, modal dan animasi ke komponen React CMS. Jangan mendesain ulang prototype.

Pendekatan yang dipilih: implementasi visual CMS sesuai prototype dengan integrasi API nyata. Alur produksi memverifikasi OTP/TOTP dan menerapkan trial melalui server; simulasi prototype tidak dipakai sebagai verifikasi.

Warna auth `navy #09111F`, `navyDeep #050A14`, `limePop #D9FA54`, `tealDeep #0F766E`, `tealTint #E6F7F5`, dan `mint #2DD4BF` mengikuti prototype melalui token auth yang terisolasi di styles. Tidak mengubah palette dashboard lain. Plus Jakarta Sans tetap memakai font lokal yang sudah terpasang; tidak membawa Tailwind CDN/Google Fonts CDN dari file demo.

## Registrasi — empat langkah

```text
Akun → Perusahaan → Template → Aktivasi / ringkasan
                                         |
                                    Submit register
                                         |
                           +-------------+-------------+
                           |                           |
                     Email/password                  Google
                           |                           |
                      Cek email                   Sesi aktif
                           |                           |
                    Verifikasi email                  |
                           +-------------+-------------+
                                         |
                                  Onboarding existing
```

### 1. Akun

Kartu tengah max-width 490px sesuai prototype. Google di atas, divider, nama lengkap, email, WhatsApp dengan prefix +62, password dengan tombol Tampilkan dan strength meter. Minimum password tetap sesuai server; indikator huruf besar/angka/simbol menjadi panduan, bukan aturan tambahan diam-diam.

Data dikumpulkan terlebih dahulu; akun baru dibuat pada submit akhir. Password dan credential Google hanya berada di memori. Refresh meminta kredensial ulang tetapi mempertahankan draft perusahaan/template/logo yang aman. Google tidak mengisi nomor WhatsApp atau password palsu seperti simulasi prototype; credential kedaluwarsa meminta koneksi ulang.

### 2. Perusahaan

Kartu max-width 580px. Nama perusahaan, lima kategori bisnis persis label prototype, zona waktu operasional WIB/WITA/WIT, serta dropzone logo opsional dengan inisial fallback.

Zona waktu dipetakan ke `Asia/Jakarta`, `Asia/Makassar`, `Asia/Jayapura`; deteksi perangkat tidak menjadi sumber data bisnis yang tidak dapat diubah. Kategori baru harus punya pemetaan/persistensi backend yang eksplisit terhadap vertical yang sudah ada; CMS tidak mengirim enum buatan atau mengaku data tersimpan bila server mengabaikannya.

PNG/JPEG/WebP sudah didukung API logo. SVG pada prototype merupakan gap backend dan dicatat pada task kontrak logo. UI tetap punya struktur dropzone yang sama; daftar format yang benar-benar bisa diunggah mengikuti kapabilitas server.

### 3. Template

Container max-width 1040px. Grid enam kartu sesuai prototype: Sporty, Clinical, Wellness, Athletic (Kinetra), Daun & Raga, Korta Club. Kartu punya thumbnail, deskripsi, badge paket, tanda Dipilih/Direkomendasikan, dan tombol mata. ID `korta-club` pada demo dipetakan ke ID API `korta`.

Enam template menjadi susunan awal registrasi; registry delapan template yang sudah ada tidak dihapus. Aktif/nonaktif dan hak paket tetap mengikuti katalog API. Badge paket hanya ditampilkan dari metadata API, tanpa klaim hardcoded.

Preview berpindah ke **modal**, tanpa panel preview permanen pada langkah lain. Gunakan renderer preview yang sudah dibuat untuk hasil website sebenarnya, dengan nama/logo bisnis. Shell, ukuran, footer URL, tombol Tutup/Gunakan Template Ini mengikuti prototype. Warna/font memakai preset template; picker warna versi lama tidak dibawa ke flow baru karena prototype tidak memilikinya.

### 4. Aktivasi

Container max-width 920px. Dua kartu: kiri identitas perusahaan, alamat booking, kategori/zona waktu/template, ringkasan trial; kanan promo, persetujuan syarat/privasi dan CTA aktivasi. Tautan Ubah/Ganti kembali ke langkah terkait tanpa kehilangan data.

Trial, promo dan alamat website adalah hasil API, bukan objek demo `PROMO_CODES` atau hasil slugify client yang dijanjikan tersedia. Jalur password tetap memerlukan verifikasi email sebelum sesi aktif. Success screen tidak menyatakan website siap menerima booking sebelum setup operasional/publikasi selesai.

FOUNDING3 memberi trial 90 hari sesuai validasi dan kuota server; manfaat baru dikonfirmasi saat aktivasi. SESIFY20 belum didukung karena diskon langganan memerlukan billing, sehingga UI menampilkan penolakan API tanpa klaim diskon. Subdomain `nama.sesify.id` tetap mengikuti kapabilitas backend; URL path-based existing dapat digunakan sampai subdomain tersedia.

Field profil perusahaan yang wajib dikirim pada submit aktivasi mengikuti kontrak registrasi backend. Draft/preview tidak menyimpan password atau credential Google. Submit produksi aktif setelah field kategori, zona waktu, template, dan akun yang diperlukan tersedia.

Ringkasan trial default dan kode promo berasal dari `registration-promos/validate`, bukan angka/paket hardcoded. Jika promo habis saat aktivasi, UI meminta persetujuan eksplisit untuk trial default: verifikasi password mengulang token yang sama dengan `accept_default_trial:true`; Google mengulang submit dengan promo default selama credential masih valid atau meminta koneksi ulang. Badge paket hanya ditampilkan dari metadata API; fixture visual opt-in tetap terpisah dari produksi.

## Login dan panel kiri

```text
+---------------------------------+---------------------------------+
| SESIFY / BOOKING CMS             |                                 |
|                                 |     Kartu Masuk ke SESIFY        |
| Canvas S-ribbon + slot pulses    |     Google                      |
| Interaksi spring / hover        |     Email workspace              |
|                                 |     Kata sandi + Tampilkan       |
| Heading dan deskripsi prototype |     Ingat saya / Lupa sandi      |
| Footer perusahaan               |     Masuk / Daftar               |
+---------------------------------+---------------------------------+
```

Pertahankan split 50/50, kartu kanan max-width 430px, logo, copy dan footer prototype. Pada mobile panel visual menjadi header pendek sebagaimana demo. Port canvas dari fungsi user `initSesifySpringCanvas`; gunakan lifecycle React dengan cleanup listener/RAF/observer dan reduced motion. Tidak mengganti animasi dengan grid lama.

Login email/Google yang tersedia tetap berfungsi, termasuk Turnstile, error email belum terverifikasi, role redirect dan resend. Checkbox Ingat saya harus mengubah persistensi sesi secara nyata, bukan dekorasi.

Microsoft dihapus dari UI register/login sesuai arahan terbaru user. Quick login/register hanya Google. Task Microsoft tetap backlog di luar scope aktif. Form tidak diprefill email/password demo.

Switcher Masuk/Daftar/Lupa Sandi/2FA adalah kontrol demo. Di produksi, 2FA hanya dibuka dari challenge login yang sah; tidak ada tombol yang melompati login. Navigasi produksi menggunakan link masuk/daftar/lupa password pada tempatnya.

## Forgot/reset password

```text
Email → Verifikasi OTP email 6 digit → Sandi baru + konfirmasi → Sukses
```

Full-screen kartu tengah dengan backdrop dan editorial stepper yang sama. Input OTP mendukung paste, auto-advance, backspace, keyboard, label aksesibel, error, expired, resend cooldown dan ubah email. Password meter, reveal dan match hint mengikuti prototype.

Jalur produksi memakai `/password-reset/request`, `/resend`, `/verify`, dan `/complete`. Challenge, cooldown resend, grant reset, expiry, dan error berasal dari server; tidak ada kode dummy yang diterima. `/reset-password?token=` tetap melayani tautan reset lama selama transisi.

## 2FA

Tampilan enam digit dan split layout sama dengan prototype. Login email/Google yang memerlukan 2FA menerima challenge tanpa token; AuthProvider menyimpan challenge hanya di memori sampai TOTP atau satu kode pemulihan berhasil diverifikasi. Tidak ada akses dashboard sebelum faktor kedua selesai.

Metode yang disetujui adalah TOTP authenticator, tanpa tombol kirim ulang. `/account/security` tersedia untuk semua role CMS melalui kartu user: enrollment QR/manual key, konfirmasi, delapan kode pemulihan sekali tampil, nonaktifkan, dan regenerasi dengan autentikasi ulang + faktor. Setelah mutasi faktor, token browser dibersihkan dan user masuk kembali sesudah menyimpan kode. Reset password biasa tidak menonaktifkan faktor kedua. WhatsApp/SMS ditunda di luar scope.

## Integrasi yang dipakai ulang dan gap backend

| Bagian | Kondisi / tindak lanjut |
| --- | --- |
| Email/password, Google, Turnstile, email verification | Gunakan fondasi existing; SES-72/73/75/76 tetap jadi referensi |
| Katalog publik, persistensi template, logo pending | Pakai ulang hasil SES-115/116/117; adaptasi UI tanpa rollback backend |
| Timezone tenant/settings | Existing SES-20 dan SES-15; delta penerimaan saat registrasi dicatat terpisah |
| Reset OTP email | SES-125: request/resend/verify/complete terintegrasi; tautan reset lama tetap tersedia |
| 2FA / MFA | SES-126: TOTP challenge, recovery, dan kontrol keamanan akun terintegrasi |
| Microsoft SSO | Dihapus dari UI; SES-127 tetap backlog, tidak dikerjakan |
| Promo registrasi FOUNDING3/SESIFY20 | SES-128: validasi dan aktivasi FOUNDING3 terintegrasi; SESIFY20 dinyatakan belum didukung; promo booking SES-31 terpisah |
| Kategori, zona waktu signup, metadata paket, SVG, URL kanonis | Profil dan katalog mengikuti kontrak API terintegrasi; SVG dan URL kanonis mengikuti kapabilitas backend terkait |
| Subdomain tenant | **Gunakan task existing SES-66**, belum tersedia produksi; tidak membuat duplikat |

Pencarian Kaneo awal dibatasi project Sesify dan mencakup kata kunci 2FA, MFA, OTP, reset, Microsoft, SSO, founding, registrasi, timezone, kategori, promo dan subdomain. Tracking implementasi mengikuti task SES-125/126/128 dan kontrak API yang disetujui.

API register menerima timezone/business_category, context slug, dan metadata plans katalog; nama/phone memakai field existing. Endpoint auth baru mengikuti kontrak yang dikunci pada spec API. Dev preview/mock tetap opt-in dan terpisah dari produksi; tidak ada credential atau OTP dummy yang diterima backend nyata. QA integrasi akhir masih menunggu keputusan user.

## Verifikasi dan acceptance user

Bandingkan prototype dan CMS pada viewport yang sama, mencakup setiap langkah, modal, login/2FA, forgot/reset, light/dark dan mobile. Toleransi hanya untuk perbedaan rendering font/browser; struktur visual tidak diinterpretasi ulang. Self-hosted font, aksesibilitas, cleanup canvas, dan verifikasi server tetap berlaku.

- [ ] Register empat langkah dan semua ukuran kartu/stepper/backdrop sesuai prototype.
- [ ] Grid enam template, modal preview, branding dan ringkasan aktivasi sesuai prototype.
- [ ] Login/2FA dan animasi panel kiri sesuai prototype pada desktop/mobile/light/dark.
- [ ] Forgot/OTP/password baru/success sesuai prototype; produksi hanya sukses setelah API mengonfirmasi.
- [ ] Integrasi existing tetap berfungsi; backend yang belum siap ditandai dependency, bukan sukses palsu.
- [ ] Semua task, dokumen dan bukti tersedia; hanya user mencentang QA/Done. Tidak build atau commit/push.

## Tracking

Parent **SES-121**, terkait SES-108 yang dipause. Scope implementasi terkait berada dalam **In Review**; checklist QA tetap kosong sampai user memutuskan.

CMS (subtask SES-121):
- **SES-122** — CMS — Registrasi empat langkah persis prototype auth
- **SES-123** — CMS — Login dan 2FA dengan panel kiri canvas prototype
- **SES-124** — CMS — Forgot/reset password dan input OTP sesuai prototype

Backend terkait kontrak produksi:
- **SES-125** — API — Pemulihan password dengan OTP email untuk auth CMS
- **SES-126** — API — Challenge 2FA login dan lifecycle faktor kedua
- **SES-127** — API — Microsoft SSO untuk login auth CMS (backlog; tidak termasuk scope disetujui)
- **SES-128** — API — Validasi promo registrasi Founding Partner dan trial
- **SES-129** — API — Lengkapi kontrak profil registrasi dan metadata template auth

Task existing yang dipakai ulang/ditautkan: **SES-66** (subdomain), **SES-12** (fondasi reset via link), **SES-15/20** (settings/timezone), **SES-72** (demo/verification), **SES-104** (banner Founding), **SES-115** (kontrak website signup). Status QA task existing tidak diubah.

Revisi FE dan kontrak API disetujui. Reset OTP, TOTP, keamanan akun, dan promo FOUNDING3 telah diintegrasikan ke CMS. Microsoft SSO dan provider OTP WhatsApp/SMS tetap ditunda. Tidak build/commit/push; status In Review menunggu QA dan keputusan Done oleh user.
