# Modul — Auth & sesi

Login/registrasi publik dan pemulihan sesi. Tidak memakai AppLayout.

## Route

| Route | Berkas | Fungsi |
| --- | --- | --- |
| `/login` | `src/app/LoginPage.tsx` | email/password (+ Turnstile) + Google; 403 `EMAIL_NOT_VERIFIED` → kirim ulang verifikasi |
| `/register` | `src/app/RegisterPage.tsx` | wizard 3 langkah: klaim demo (promo) → tentang bisnis (password/Google) → cek email |
| `/verify-email?token=` | `src/app/VerifyEmailPage.tsx` | anonim; verifikasi email → auto-login → `/onboarding` (token kosong/400 → form kirim ulang; 409 → sudah terverifikasi + tautan `/login`) |
| `/forgot-password` | `src/app/ForgotPasswordPage.tsx` | minta tautan reset password lewat email |
| `/reset-password?token=` | `src/app/ResetPasswordPage.tsx` | buat password baru dari tautan email |
| `/` | `src/app/router.tsx` | redirect ke home per role |

Guard: `src/app/router.tsx` (`requireAuth`, `requireRole`), sesi:
`src/lib/auth.tsx` + `src/lib/auth-snapshot.ts`.

## Endpoint

| Method | Path | Fungsi |
| --- | --- | --- |
| POST | `/api/public/v1/auth/login` | login → `{tokens:{access_token,refresh_token}, user}` |
| POST | `/api/public/v1/auth/register` | password → `201 {verification_sent, email, expires_in_minutes}` (tanpa token); Google → `201 {tokens, user}` |
| POST | `/api/public/v1/auth/verify-email` | tukar token email → `{tokens, user}` (auto-login); 400 `EMAIL_VERIFICATION_USED` (tautan sudah dipakai), 409 `EMAIL_ALREADY_VERIFIED` (email sudah terverifikasi) |
| POST | `/api/public/v1/auth/resend-verification` | kirim ulang email verifikasi → `{sent:true}` (rate limit 429) |
| POST | `/api/public/v1/auth/google` | login Google (email belum terdaftar → `404`) |
| POST | `/api/public/v1/auth/refresh` | rotasi token |
| POST | `/api/public/v1/auth/forgot-password` | kirim link reset (selalu 200 untuk email valid) |
| POST | `/api/public/v1/auth/reset-password` | tukar token → password baru |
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

- Register menerima `business_name, vertical, email, phone?, name?, password?`
  atau `google_credential`, plus `promo_code?`, `turnstile_token?`; email terpakai → `409`.
  Enum `vertical`: `padel | yoga | pilates | clinic | other`.
- Wizard register: step 1 kode promo (prefill `?promo=`, fallback `DEMO1BULAN`),
  step 2 data bisnis + Turnstile, step 3 cek email + tombol kirim ulang.
  Password path tidak menyimpan token; Google path langsung login → `/onboarding`.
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
- `VITE_GOOGLE_CLIENT_ID` kosong → tombol Google mock via `VITE_MOCK_GOOGLE_EMAIL`.

## Changelog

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
