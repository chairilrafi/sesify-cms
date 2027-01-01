# sesify-cms

Dashboard web role-based (1 app, 3 role). Dev server Vite **`:3111`**
(`strictPort`), API `sesify-api` `:3110` (env `VITE_API_URL`).

> **Status saat ini: dummy mode.** Seluruh halaman berjalan terhadap data mock
> in-memory (`src/mock/`). Mock menjawab URL & bentuk respons yang identik
> dengan kontrak API di `docs/prd/`. Untuk beralih ke API asli:
> `VITE_USE_MOCK=false` — tidak ada perubahan kode halaman.

## Arsitektur

| Aspek | Isi |
| --- | --- |
| Stack | React 19 + Vite 6 + TanStack Router/Query + axios + Tailwind 4 |
| Desain | **kova-admin** (SSOT template) — lihat `DESIGN.md` (token `@theme`, dark class `.dark`, accent switcher, shell/topbar/auth/overlay/primitif kova) |
| Tema | class `.dark` di `<html>` (tetap set `data-theme`), toggle Light/Dark/System, satu accent SSOT SESIFY lime (`--color-limeAccent: #d9fa54`), anti-FOUC di `index.html` |
| Auth | JWT di `localStorage` (`sesify.access_token` / `sesify.refresh_token`) |
| Envelope | `api` unwrap `{data}` sekali via interceptor; halaman terima payload mentah |
| Guard | `beforeLoad` per area: `requireAuth` lalu `requireRole([...])` |
| Home | `/` redirect: superadmin → `/console/overview`, owner → `/overview`, staff → `/staff/today` |
| Layout | `AppLayout`: sidebar kova 260→76px (collapse class `body.sidebar-collapsed`) + topbar 64px (breadcrumb, Command Palette ⌘K, accent switcher, tema, akun) |
| Mock | `src/mock/adapter.ts` (axios adapter) + `src/mock/handlers.ts` (router) + `src/mock/data.ts` (fixtures) |

Setiap halaman menjelaskan tujuannya di `DESIGN.md` (komponen) dan `docs/prd/`
(kontrak data).

## Area → doc

| Area | Route | Doc |
| --- | --- | --- |
| Auth + menu | `/login`, `/register`, `/` | `auth.md`, `prd/module-auth.md` |
| Console superadmin | `/console/*` | `console.md` |
| Tenant owner | `/overview`, `/sites`, … | `tenant.md`, `prd/module-*.md` |
| Penjualan (owner) | `/promos`, `/packages`, `/payment` | `tenant.md` |
| Staff operasional | `/staff/*` | `staff.md`, `prd/module-booking.md` |
| Kontrak API | — | **`prd/`** (PRD per modul + ringkasan delta) |
| Konvensi URL API | — | **`ARCHITECTURE.md`** (trailing slash, `api` vs `publicApi`) |
| Per-modul (route → endpoint) | — | **`modules/`** (16 modul) |
| Desain | — | **`DESIGN.md`** |

## Struktur file

```
src/
  app/            halaman (satu file per route) + router.tsx
  layout/         AppLayout (rail), AuthLayout
  lib/            api.ts (axios + refresh), auth.tsx, theme.tsx (+theme system)
  shared/         komponen primitif (Card, Button, Input, Table, Dialog, ...)
  shared/chart/   LineChart, BarChart, Sparkline, DonutChart, BarMeter
  mock/           data.ts, handlers.ts, adapter.ts  (dummy mode)
  styles/         tokens.css (3 lapis), globals.css (@theme inline)
```

## Menjalankan

```bash
npm install
npm run dev          # http://localhost:3111  (API asli)
VITE_USE_MOCK=true npm run dev    # mock in-memory (tanpa backend)
```

Verifikasi: `npm run typecheck` · `npm run lint` (biome).

## Login (mode mock)

Form email/password: isi email mana pun yang cocok pola role, password bebas
(min 4 karakter).

| Role | Email |
| --- | --- |
| superadmin | `superadmin@sesify.id` |
| owner | `owner@padelkuningan.id` |
| staff | `staff@padelkuningan.id` |

Role ditentukan dari email (mengandung `super` / `staff`; sisanya owner).

Tombol **Lanjutkan dengan Google** ikut jalur mock lewat
`POST /api/public/v1/auth/google`, mengirim kredensial berbentuk ID token.
Email yang dipakai diatur `VITE_MOCK_GOOGLE_EMAIL`. Begitu
`VITE_GOOGLE_CLIENT_ID` diisi, tombol otomatis beralih ke Google Identity
Services asli tanpa perubahan kode.

## QA browser

`scripts/audit-cms-pages.py` — login sebagai owner/superadmin/staff (kredensial
seed, override env `OWNER_EMAIL`/`ADMIN_EMAIL`/`STAFF_EMAIL`, `AUDIT_PASSWORD`),
buka semua halaman lewat Chromium (Playwright), gagal bila ada respons >= 400,
error boundary, atau "Akses ditolak". Target `CMS_URL` (default
`http://localhost:3111`), `API_URL` (default `http://localhost:3110`).
Butuh `pip install playwright` + `playwright install chromium`.

```bash
python3 scripts/audit-cms-pages.py           # 27 halaman (owner 16, superadmin 8, staff 3)
python3 scripts/audit-cms-pages.py owner     # satu role saja
```

## Changelog

- 2026-12-26: style disamakan persis ke SSOT kova-admin — token kova (`@theme` canvas/surface/subtle/hairline/ink/limeAccent/tealAccent/promo/sage/authVoid/danger), dark mode class `.dark`, accent switcher kova (lime/mint/sky/lavender/peach/rose), shell sidebar 260/76 + topbar 64 + CommandPalette, auth page kova, overlay Dialog/SidePanel/Toast kova, primitif shared + chart memakai token kova. Alias kompatibilitas lama dipasang untuk halaman tahap 2; 4 halaman auth & `src/app/*` lain tidak diubah logikanya.
- 2026-12-26: rebrand total `sesify-cms` + desain hybrid SESIFY/kova-admin: token `--sesify-*` (navy `#09111F`, lime `#D9FA54`, mint `#2DD4BF`, teal `#0F766E`, mist `#F4F7FB`), accent switcher (`sesify.accent`), shell baru (rail 248→68, topbar 64px, sidepanel/modal/toast kova), auth split dengan grid tile + beam animasi, logo `Logo`/`LogoMark`.
- 2026-12-17: script QA browser `scripts/audit-cms-pages.py` (27 halaman CMS,
  0 respons >=400, 0 error boundary).
- 2026-12-15: wizard onboarding `/onboarding` (modul `onboarding`), banner
  setup di `/overview`, redirect register → `/onboarding`, guard bundle mock
  (`npm run check:bundle`), Dockerfile/CI `VITE_USE_MOCK=false`.

- 2026-09-19: modul `settings` (owner + console), `audit`, withdrawal owner;
  dokumentasi `docs/modules/` per modul.
- 2026-09-17: dokumentasi awal.
- 2026-09-17: redesign SESIFY + light/dark, komponen bersama, chart SVG, role
  guard, mock layer, PRD per modul.
- 2026-09-17: halaman login — tombol Google, hapus "masuk cepat"; endpoint
  mock `auth/google`.
- 2026-09-18: rute owner dipindah ke root level (tanpa prefix `/app`); semua
  path pakai bahasa Inggris (`/calendar`, `/staff/calendar`).
