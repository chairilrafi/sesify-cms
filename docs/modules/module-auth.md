# Modul — Auth & sesi

Login/registrasi publik dan pemulihan sesi. Tidak memakai AppLayout.

## Route

| Route | Berkas | Fungsi |
| --- | --- | --- |
| `/login` | `src/app/LoginPage.tsx` | email/password (+ Turnstile) + Google; 403 `EMAIL_NOT_VERIFIED` → kirim ulang verifikasi |
| `/register` | `src/app/RegisterPage.tsx` | empat langkah: akun → perusahaan → template → aktivasi; submit hanya di aktivasi, lalu cek email (password) atau onboarding (Google) |
| `/verify-email?token=` | `src/app/VerifyEmailPage.tsx` | anonim; verifikasi email → auto-login → `/onboarding` (token kosong/400 → form kirim ulang; 409 → sudah terverifikasi + tautan `/login`) |
| `/forgot-password` | `src/app/ForgotPasswordPage.tsx` | request OTP email, verifikasi, lalu ganti sandi dengan reset grant |
| `/two-factor` | `src/app/TwoFactorPage.tsx` | verifikasi TOTP atau kode pemulihan sebelum sesi dibuat |
| `/account/security` | `src/app/AccountSecurityPage.tsx` | enrollment, nonaktifkan 2FA, dan regenerasi kode pemulihan milik user semua role |
| `/reset-password?token=` | `src/app/ResetPasswordPage.tsx` | jalur tautan reset lama tetap tersedia |
| `/` | `src/app/router.tsx` | redirect ke home per role |

Guard: `src/app/router.tsx` (`requireAuth`, `requireRole`), sesi:
`src/lib/auth.tsx` + `src/lib/auth-snapshot.ts`.

## Endpoint

| Method | Path | Fungsi |
| --- | --- | --- |
| POST | `/api/public/v1/auth/login` | login → `{tokens:{access_token,refresh_token}, user}` |
| POST | `/api/public/v1/auth/register` | password → `201 {verification_sent, email, expires_in_minutes}` (tanpa token); Google → `201 {tokens, user}`; menerima `slug` opsional (`400 INVALID_SLUG`, `400 RESERVED_SLUG`, `409 SLUG_TAKEN`) |
| GET | `/api/public/v1/tenants/check-slug` | cek ketersediaan subdomain publik (`?slug=` atau fallback `?name=`) → `{slug, domain, available, reason, suggestion}` (rate limit 60/mnt/IP) |
| POST | `/api/public/v1/auth/verify-email` | tukar token email → `{tokens, user}` (auto-login); 400 `EMAIL_VERIFICATION_USED` (tautan sudah dipakai), 409 `EMAIL_ALREADY_VERIFIED` (email sudah terverifikasi) |
| POST | `/api/public/v1/auth/resend-verification` | kirim ulang email verifikasi → `{sent:true}` (rate limit 429) |
| POST | `/api/public/v1/auth/google` | login Google (email belum terdaftar → `404`) |
| POST | `/api/public/v1/auth/refresh` | rotasi token |
| POST | `/api/public/v1/auth/forgot-password` | kirim link reset (selalu 200 untuk email valid) |
| POST | `/api/public/v1/auth/reset-password` | tukar token → password baru |
| POST | `/api/public/v1/auth/password-reset/request`, `/resend`, `/verify`, `/complete` | OTP email → reset grant → sandi baru; expiry dan cooldown dari server |
| POST | `/api/public/v1/auth/2fa/verify`, `/recover` | challenge login TOTP/recovery → `{tokens,user}` |
| GET/POST | `/api/console/v1/auth/2fa`, `/enroll`, `/confirm`, `/disable`, `/recovery-codes` | status, enrollment QR/manual key, dan pengelolaan faktor sendiri |
| POST | `/api/public/v1/auth/registration-promos/validate` | manfaat promo server; kuota belum dipesan sampai aktivasi |
| GET | `/api/console/v1/auth/me` | sesi aktif (semua role) → `{id, role, tenant_id, site_id, email?, tenant_name?, site_name?, tenant_status?, trial_ends_at?}`; `tenant_status` (`trial|active|suspended`) & `trial_ends_at` hanya untuk owner/staff |

## Mode baca-saja (tenant suspended)

- `AuthUser` (`src/lib/auth.tsx`) menambah `tenant_status?: "trial"|"active"|"suspended"|null`
  dan `trial_ends_at?: string|null`, diisi dari `/auth/me` (fallback `decodePayload` tetap
  membiarkan field opsional kosong).
- Context `useAuth()` mengekspos `isReadOnly` = `user.role !== "superadmin" && user.tenant_status === "suspended"`.
- `AppLayout` menampilkan `Banner` `tone="warn"` di atas `<Outlet/>`:
  "Masa demo habis — mode baca saja. Hubungi admin untuk mengaktifkan." Superadmin tidak pernah lihat.
- `src/lib/api.ts` request interceptor `api` (bukan `publicApi`): bila snapshot auth
  (`getAuthSnapshot().user`) suspended & method bukan GET/HEAD/OPTIONS & path diawali
  `/api/tenant/v1` → reject sebelum request dengan error 403 + `response.data.message`
  berisi pesan yang sama (`READ_ONLY_MESSAGE`). Login/logout/refresh (`publicApi`) tidak diblok.
  Server tetap menolak 403 untuk mutasi tenant suspended.

## Catatan

- Register menerima `business_name, slug?, vertical, email, phone?, name?, password?`
  atau `google_credential`, plus `timezone?`, `business_category?`, `promo_code?`, `turnstile_token?`; email terpakai → `409`; slug invalid/reserved → `400 INVALID_SLUG` / `400 RESERVED_SLUG`; slug terpakai → `409 SLUG_TAKEN` (menyertakan `data.suggestion`).
  Enum `vertical`: `padel | yoga | pilates | clinic | other`.
- Step 2 `/register` menampilkan field subdomain (`SubdomainField` di `src/features/registration/SubdomainField.tsx`) dengan prefix tetap `https://` dan suffix `.sesify.id`, otomatis ter-slugify dari nama perusahaan sampai diedit manual (tombol **Reset** atau kosongkan input untuk sinkron ulang). Pemeriksaan ketersediaan di-debounce 400ms via `GET /api/public/v1/tenants/check-slug` (`?slug=` atau fallback `?name=`) dengan indikator status tersedia/dipakai/reserved/invalid serta tombol saran (`Pakai <suggestion>?`). Error slug saat submit (`INVALID_SLUG`, `RESERVED_SLUG`, `SLUG_TAKEN`) mengembalikan user ke Step 2 dengan pesan server & saran bila ada. Draft IndexedDB v1 menyimpan field opsional `slug` dan `slugEdited`.
- Step 4 `/register` menambahkan baris **`Website`** (`https://<slug>.sesify.id`) tepat di bawah baris **`Template`**.
- Registrasi memakai `AuthFlow` fullscreen sesuai prototype: Akun (nama/email/WhatsApp +62/password atau Google), Perusahaan (lima kategori, WIB/WITA/WIT, logo), enam Template (Sporty, Clinical, Wellness, Athletic, Daun & Raga, Korta), Aktivasi dua kartu (ringkasan/promo/terms/Turnstile). Preview renderer web hanya pada modal ikon mata. Tidak ada picker warna atau panel preview permanen. Refresh kembali ke Akun untuk meminta credential ulang. Query vertical/email/promo tetap diterima; promo yang dipilih divalidasi lewat API sebelum submit.
- Katalog anonim `GET /api/public/v1/templates` hanya aktif beserta preset warna/font. `website?: {template_id,primary_color}` dikirim saat register; pilihan tersimpan atomik pada server, bertahan saat email diverifikasi di perangkat lain. Response membawa `registration_context.{tenant_id,tenant_slug}`; error `REGISTRATION_VERIFICATION_DELIVERY_FAILED` dengan `data.account_created=true` menampilkan resend/login tanpa membuat akun ulang.
- Preview iframe memakai `${VITE_WEB_URL}/preview/templates/{id}` (dev default `http://localhost:3112`), protokol `sesify:preview:ready/update` versi 1 dengan origin/source tervalidasi. Nama, warna, vertical, dan File logo diteruskan melalui postMessage; tidak ada credential dalam URL/payload. Preview memakai konten contoh; timeout 10 detik memberi retry dan pendaftaran tetap bisa dilanjutkan. `VITE_WEB_URL` harus sama origin web yang mengizinkan CMS melalui `NEXT_PUBLIC_CMS_URL`.
- Draft IndexedDB versi 1 berlaku 24 jam: bisnis/kategori/timezone/tampilan/promo/langkah 1–4 dan File logo, tanpa email/password/token/credential. Browser yang menolak storage tetap berfungsi selama tab terbuka. Pending draft sesudah signup diikat ke tenant ID dan tidak ditimpa draft anonim; verifikasi selesai tanpa logo menghapus draft. Refresh status cek email meminta email kembali untuk resend tanpa mempersistenkannya.
- Logo PNG/JPEG/WebP maksimal 2 MiB dipreview lokal; setelah login owner tenant yang cocok, dialog opsional menawarkan pasang/ganti logo atau lanjut tanpa logo. Multipart `image` + `expected_logo_url` mencegah overwrite antarperangkat; 409 `LOGO_CHANGED` meminta muat ulang dan pilihan eksplisit. Skip/sukses membersihkan hanya draft tenant yang cocok. Logo yang tidak ada pada perangkat verifikasi bisa diunggah melalui Pengaturan.
- Password path tidak menyimpan token; Google path langsung login → `/onboarding`. Verifikasi email adalah status sesudah form, bukan langkah form tambahan. Header/mark dan favicon CMS mengikuti web; judul tab register/verify dipulihkan saat keluar halaman.
- Login/forgot-password mengirim `turnstile_token`. 403 `EMAIL_NOT_VERIFIED` dari
  login → pesan + tombol "Kirim ulang verifikasi" inline.
- `TurnstileWidget` (`src/shared/TurnstileWidget.tsx`): script explicit render,
  `remove` saat unmount, `resetKey` untuk reset setelah submit gagal. Env
  `VITE_TURNSTILE_SITE_KEY` kosong → widget tidak dirender dan token tidak dikirim.
- `/verify-email`: effect dijaga `useRef` agar POST verify tidak dipanggil 2×
  (React StrictMode; token sekali pakai). User yang sudah login tanpa token → redirect home.
  `verifyEmail` membungkus error lewat `toApiError` (`status` + `code` terbawa). State halaman:
  `already` (409) → info box + tautan `/login`; `used` (400 `EMAIL_VERIFICATION_USED`) →
  pesan tautan sudah dipakai + form kirim ulang; `invalid` (400 lain) → pesan tautan tidak
  valid/kedaluwarsa + form kirim ulang; 403 → "Akun Anda nonaktif. Hubungi admin."
- Google login email tak dikenal → `404 GOOGLE_ACCOUNT_NOT_REGISTERED` →
  halaman mengarahkan ke `/register`.
- `VITE_GOOGLE_CLIENT_ID` kosong → tombol Google disembunyikan. Signup Google/email sama-sama menunggu token Turnstile bila dikonfigurasi.

## Changelog

- 2026-12-30 (`SES-185`): auto subdomain tenant (`<slug>.sesify.id`) live preview & field editable di Step 2 `/register` (`SubdomainField` + debounce 400ms `check-slug` + saran + handling `INVALID_SLUG`/`RESERVED_SLUG`/`SLUG_TAKEN` terpisah dari 409 email), field opsional `slug`/`slugEdited` di draft, `slug` opsional di `RegisterInput`, dan baris `Website` di Step 4.

- 2026-12-27: registrasi bisnis → tampilan → akun dengan preview web asli, draft lokal 24 jam, persistensi pilihan server, pending logo tenant-bound dengan compare-and-set, pemulihan email delivery, dan favicon/mark SESIFY. QA akhir tetap dilakukan user; tidak mencentang checklist otomatis.

- 2026-12-27: polish desain wizard `/register` — grid 2 kolom (≥sm) untuk
  nama usaha/segmen + nama/WA, input lebih ringkas, hint dipindah ke label,
  step indicator jadi bar progress tipis (label sr-only); perilaku/field tetap.

- 2026-12-27: mode baca-saja saat tenant `suspended`: `AuthUser.tenant_status`/`trial_ends_at`
  dari `/auth/me`, `isReadOnly` di context, banner global di `AppLayout`, blokir mutasi
  `/api/tenant/v1` di request interceptor `api` (error 403 pesan "Masa demo habis — …").

- 2026-12-27: `/verify-email` bedakan 409 `EMAIL_ALREADY_VERIFIED` (info + tautan masuk)
  dan 400 `EMAIL_VERIFICATION_USED` (tautan sudah dipakai + form kirim ulang);
  `verifyEmail` membungkus error via `toApiError`.

- 2026-12-27: wizard register 3 langkah + halaman `/verify-email`; Turnstile di
  register/login/forgot-password (`VITE_TURNSTILE_SITE_KEY`); verifikasi email
  (`verify-email`, `resend-verification`); login 403 `EMAIL_NOT_VERIFIED` →
  kirim ulang verifikasi; `RegisterInput` + `promo_code`, `turnstile_token`.

- 2026-12-15: halaman `/forgot-password` + `/reset-password`; link "Lupa
  password?" di `/login`; error 503 ditampilkan bila email belum dikonfigurasi.

- 2026-12-15: register sukses (email/Google) mengarah ke `/onboarding` untuk
  owner baru; owner yang sudah login tetap ke home rolenya.

- 2026-09-19: dokumentasi modul.

## Auth prototype (2026-12-28)

- Google satu-satunya SSO. Kredensial Google hanya di memori, klaim hanya untuk prefill; API memverifikasi token saat aktivasi. Credential kedaluwarsa meminta koneksi ulang, tanpa nomor/password palsu.
- Kontrak kategori: `padel-sports | pilates-yoga | klinik | gym-fitness | wellness-spa`. Vertical masing-masing `padel | pilates | clinic | other | other`; timezone `Asia/Jakarta | Asia/Makassar | Asia/Jayapura`. Katalog `plans` menjadi sumber badge paket; tidak ada klaim paket buatan.
- Ingat saya mengatur penyimpanan token: dicentang → localStorage, tidak dicentang → sessionStorage. Refresh token menggunakan penyimpanan yang sama; logout menghapus kedua lokasi. Ini persistensi browser, bukan perubahan durasi token server.
- Canvas S-ribbon/slot dari prototype di `authCanvas.ts`, tanpa CDN; listener/RAF/timer dibersihkan dan reduced-motion menampilkan frame statis. Token/style terisolasi di `src/styles/auth.css`, palette dashboard tidak diganti.
- Reset produksi memakai OTP email: `request` memberi challenge dan waktu resend/expiry; `verify` memberi grant lima menit; `complete` mengganti sandi. UI menghormati error domain dan `retry_after_seconds`. Jalur tautan lama `/reset-password?token=` tetap tersedia.
- Login email/Google menerima union `{tokens,user}` atau `{two_factor_required,challenge_id,method,expires_at}`. Challenge disimpan hanya di memori AuthProvider; tidak ada token sebelum TOTP/recovery berhasil. Pilihan Ingat saya tetap menentukan lokasi penyimpanan token setelah faktor kedua. Challenge hilang saat expiry/logout/reload.
- Kontrol `/account/security` tersedia bagi superadmin, owner, dan staff melalui kartu user. Enrollment menampilkan QR dari API dan kunci manual hanya saat pending; kode pemulihan delapan buah hanya ditampilkan sekali. Confirm/disable/regenerasi menghapus token browser dan meminta login kembali setelah kode disimpan. Respons confirm yang hilang: login dengan authenticator lalu regenerasi dengan reauth dan faktor.
- Ringkasan trial dan promo berasal dari `/registration-promos/validate`; FOUNDING3 bisa memberi 90 hari sesuai kuota server, SESIFY20 ditolak sebagai belum didukung. Ketersediaan dikonfirmasi saat aktivasi. Jika 409 `REGISTRATION_PROMO_UNAVAILABLE`, verifikasi email meminta persetujuan trial default lalu retry token yang sama; Google meminta pilihan default dan retry submit selama credential valid, atau reconnect jika kadaluwarsa. Alamat booking tetap ditetapkan backend; setup/publikasi tetap diperlukan.
