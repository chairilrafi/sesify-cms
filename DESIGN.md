# DESIGN.md — SESIFY CMS · Design System (SSOT kova-admin)

Sumber kebenaran visual untuk dashboard `sesify-cms` (owner/staff/superadmin).
Fondasi token, warna, dark mode, shell, topbar, auth, overlay, dan primitif **disamakan
persis** dengan design system template `kova-admin` (`template/kova-admin/src/index.css`).
Brand SESIFY hanya tampil di mark/logo (`shared/Logo.tsx`) dan copy UI.

Agent & developer **wajib** merujuk file ini sebelum menambah warna, font, komponen,
atau token. Seluruh nilai ada di `src/styles/tokens.css` + `src/styles/globals.css`
(`@theme`, `@theme inline`, `@custom-variant dark`).

---

## 1. Stack & struktur

| Aspek | Isi |
| --- | --- |
| Stack | React 19 + Vite 6 + TS + Tailwind 4 (`@tailwindcss/vite`) + TanStack Router/Query/Table + axios + Biome 2 |
| Tokens | `src/styles/tokens.css` — `@theme` kova + alias kompatibilitas light/dark |
| CSS global | `src/styles/globals.css` — `@custom-variant dark (&:where(.dark, .dark *))`, `@theme inline` kelas lama, seluruh mekanik shell/auth/motion kova |
| Dark mode | class `.dark` di `<html>` (mekanisme kova) + tetap `data-theme` untuk kompatibilitas |
| Accent | Satu warna SSOT SESIFY: `--color-limeAccent: #d9fa54` (tanpa accent switcher) |
| Theme persist | `localStorage` key `sesify.theme` (`light` / `dark` / `system`) |
| Fokus kontrol | Ring dan border input/selector mengikuti accent CMS melalui token bersama |
| Selector tampilan | `SegmentedControl` menggunakan accent aktif untuk pilihan grid/list dan pilihan segmentasi lain |
| Anti-FOUC | skrip inline di `index.html` menambah class `dark` sebelum bundle |
| Font | self-host `@fontsource`: Plus Jakarta Sans 500/600/700/800, Inter 400/500/600, JetBrains Mono 400/500 |
| Brand | `LogoMark` (path tunggal `currentColor`) di dalam lingkaran `bg-inkPrimary dark:bg-limeAccent`; wordmark `SESIFY` + sub `BOOKING CMS` |

---

## 2. Token kova (`@theme`)

### 2.1 Warna

| Token | Light | Dark | Pakai |
| --- | --- | --- | --- |
| `canvas` | `#f7f9fb` | `#0b0d11` (`darkCanvas`) | latar aplikasi |
| `surface` | `#ffffff` | `#13161d` (`darkCard`) | kartu, sidebar, topbar, dialog |
| `subtle` | `#f1f4f8` | `#1a1e27` (`darkSubtle`) | input, toolbar, hover, pill |
| `hairline` | `#e8ecef` | `#232834` (`darkHairline`) | border 1px |
| `inkPrimary` | `#111318` | `#f3f5f8` (`darkInk`) | teks utama |
| `inkSecondary` | `#6b7280` | `#94a0b4` (`darkSecondary`) | teks sekunder, label |
| `inkMuted` | `#9ca3af` | `slate-500` | teks redup, divider breadcrumb |
| `limeAccent` | `#d9fa54` | — | aksen utama SESIFY (selaras `LogoBadge` & `--auth-lime`) |
| `tealAccent` | `#2ec4be` | — | fokus, indikator ok, link |
| `softMint` | `#a4e5e0` | — | gradasi/aksen lembut |
| `periwinkle` | `#b6c7fa` | — | info, dot toast |
| `promoLight` / `promoDark` | `#eef3fe` / `#1b2135` | — | kartu promo/info |
| `promoBorder` / `promoBorderDark` | `#dce6fb` / `#2a3352` | — | border kartu promo |
| `sageCard` / `sageDark` | `#d3e9da` / `#163029` | — | status ok, avatar |
| `sageInk` / `sageInkDark` | `#17281f` / `#a7f3d0` | — | teks di atas sage |
| `sageSubtle` | `#4a6656` | — | aksen sage redup |
| `authVoid` | `#0b0e14` | — | panel kiri auth |
| `danger` | `#ef4444` | — | error/destruktif |

Shadow: `--shadow-card`, `--shadow-cardDark`, `--shadow-drawer`, `--shadow-popover` (nilai
kova persis). Easing: `--ease-spring: cubic-bezier(0.22, 1, 0.36, 1)`.

### 2.2 Accent tunggal (SSOT)

CMS memakai satu warna aksen brand SESIFY: `--color-limeAccent: #d9fa54` di `src/styles/tokens.css`
(dirujuk juga oleh `LogoBadge` via `text-limeAccent` dan `--auth-lime` di `src/styles/auth.css`).
Accent switcher multi-warna sudah dihapus.

### 2.3 Alias kompatibilitas (tahap migrasi)

`tokens.css` mendefinisikan alias lama di `:root` dan `.dark` — semuanya **diturunkan
dari token kova**:

- Permukaan/teks: `--bg`→canvas, `--elevated`→surface, `--fg`→inkPrimary,
  `--muted-fg`→inkSecondary, `--hairline-c`, `--hairline-soft`→subtle,
  `--control-bg`→subtle, `--control-border`, `--primary`→inkPrimary (dark: limeAccent),
  `--primary-hover`, `--accent`→limeAccent, `--accent-soft`, `--accent-soft-strong`,
  `--on-accent`, `--inverse-bg`, `--on-inverse`, `--on-primary`.
- Status: `--status-{ok,warn,info,danger,neutral}-{bg,fg}` dipetakan ke sage/lime/promo/red.
- Chart: `--chart-1..4` (teal, lime, periwinkle, ink), `--chart-grid`, `--chart-axis`,
  plus `--color-chart-1..4` (dipakai chart SVG).
- Radius: `--card-radius:24px`, `--control-radius:14px`, `--pill-radius:9999px`,
  `--bezel-pad:0px`, `--bezel-radius:24px`.
- Shadow/motion/focus: `--shadow-ambient`, `--shadow-ambient-strong`, `--shadow-inset-hi`,
  `--focus-ring`, `--focus-ring-color`, `--dur-fast/base/slow/spring`, `--ease-soft`,
  `--ease-out-soft`, `--ease-in-out-soft`.
- Rail/auth/crystal: `--rail-*`, `--auth-panel-*`, `--crystal-*`, `--rhythm-line`,
  `--mesh-line`, `--refraction`, `--grain-opacity`, `--shell-bg`.

`globals.css` `@theme inline` memetakan nama kelas lama (`bg-bg`, `text-fg`,
`border-hairline`, `border-hairline-soft`, `bg-elevated`, `bg-hairline-soft`,
`bg-hairline`, `bg-control`, `text-muted`, `text-primary`, `text-primary-hover`,
`bg-primary`, `bg-primary-hover`, `text-on-primary`, `bg-on-primary`, `border-accent`,
`bg-accent`, `text-on-accent`, `divide-hairline-soft`, `ring-primary`, `ring-fg`,
`ring-elevated`, `ring-accent`, `text-inverse`, `bg-inverse`, `text-on-inverse`, `bg-fg`,
`border-fg`, `font-tabular`) ke token kova; `dark:` dan modifier opacity bekerja karena
alias berubah di `.dark`.

Utilitas kompatibel yang dipertahankan: `.bezel`, `.bezel-core`, `.meta-label`,
`.prism-band`, `.app-rail-link`, `.app-rail-icon`, `.font-tabular`, `.rise`, `.grain`,
`.no-scrollbar`.

---

## 3. Dark mode

- Mekanisme kova: `document.documentElement.classList.toggle("dark", resolved === "dark")`
  (`lib/theme.tsx`), `data-theme` tetap diset untuk kompatibilitas.
- `@custom-variant dark (&:where(.dark, .dark *))` → kelas `dark:` bekerja di mana pun.
- `index.html`: body `bg-canvas dark:bg-darkCanvas text-inkPrimary dark:text-darkInk`.
- Hook `useTheme()` → `{ mode, resolved, setMode }`; key `sesify.theme`;
  mode `system` mengikuti `prefers-color-scheme`.

---

## 4. Shell (kova persis)

**AppLayout** (`layout/AppLayout.tsx`):

- **Sidebar** 260px (`lg:sticky`, mobile drawer + scrim `bg-black/45 backdrop-blur-[1px]`).
  Collapse memakai class `body.sidebar-collapsed` → lebar **76px** (CSS `.sidebar-shell`),
  item terpusat + tooltip `::after data-tooltip`; persist `sesify.rail.collapsed`.
  - Header: 64px, brand `w-9 h-9 rounded-full bg-inkPrimary dark:bg-limeAccent` + LogoMark,
    teks `SESIFY` / `BOOKING CMS`, tombol close mobile.
  - Nav: grup `NAV[role]`, label `sb-section` 10px uppercase, item `.sb-item` pill
    `rounded-full text-[13px]`, aktif `bg-inkPrimary dark:bg-limeAccent text-white dark:text-inkPrimary`,
    badge readiness `bg-limeAccent text-inkPrimary rounded-full tabular-nums`, anak accordion
    `.sb-children` + `.sb-chevron` + border-left, tetap logika `search.section`.
  - Footer: kartu promo owner (readiness `useWebsiteReadiness(true)` → `Lengkapi` ke `/content`),
    versi collapsed `.promo-collapsed`; kartu dapat ditutup dan preferensi tersimpan di perangkat.
- Menu navigasi collapsed memakai area 44×44px yang terpusat; gap label disembunyikan agar ikon tetap tepat di tengah.
- Pergantian tema tersedia di topbar; warna bertransisi 250ms dan menghormati preferensi reduced motion.

- **Topbar** (`layout/Topbar.tsx`, 64px): `bg-surface/90 dark:bg-darkCard/90 backdrop-blur-md`
  `border-b`; kiri: tombol mobile, toggle sidebar `#sidebarToggleIcon`, breadcrumb
  (`group / page` dari `crumbsFor`); kanan: tombol Command Palette (`⌘K`), accent switcher
  (popover 204px 2 kolom 6 swatch), toggle tema sun/moon, menu akun (`rounded-[16px]
  shadow-popover`, Beranda/Keamanan akun/Keluar). Informasi akun hanya ada di topbar.
- **CommandPalette** (`layout/CommandPalette.tsx`): overlay `bg-black/50 backdrop-blur-xs`,
  card `rounded-[22px] shadow-drawer max-w-[540px] animate-pop`, input cari, `⌘K`/`Ctrl+K`
  global listener di AppLayout, Esc/backdrop menutup; item flatten NAV role aktif.
- **Main**: `animate-page p-4 sm:p-6 lg:p-7 max-w-[1440px]`.

---

## 5. Overlay & shared primitives (API tetap)

| Komponen | Gaya kova |
| --- | --- |
| `Dialog` | overlay `bg-black/50 backdrop-blur-xs`, panel `rounded-[24px] p-6 shadow-drawer animate-pop`, judul 17px bold, close bulat `bg-subtle`, footer `justify-end gap-2.5`, focus trap + Esc + scroll lock. Size sm 380 / md 450 / lg 600 / xl 760 |
| `SidePanel` | `.sidepanel-shell` (top 76px, right/bottom 16px, width min(420px, 100vw-32px), z-45) + `.sidepanel-scrim`; panel `bg-surface/95 dark:bg-darkCard/95 backdrop-blur-md rounded-[24px] shadow-drawer`, header `px-6 py-4`, judul 15.5px bold, body `p-6`, footer `px-6 py-4`, Esc + focus trap; prop `width` di-`!` agar menang atas lebar CSS |
| `Toast` | stack `fixed bottom-5 right-5 z-50 max-w-[350px] gap-2.5`; item `toast-enter rounded-[16px] px-4 py-3 shadow-popover` + dot: ok `tealAccent`, danger `danger`, warn `limeAccent`, info `periwinkle`; API `useToast({title,description,tone: ok|danger|info|warn})` |
| `Button` | `rounded-full`; primary dan accent memakai `bg-accent text-on-accent` sesuai tema; secondary `bg-subtle dark:bg-darkSubtle`; outline border hairline; ghost hover subtle; danger `bg-red-50 ... hover:bg-danger`; size xs–lg, `block`, `leadingIcon`, `trailingIcon`, `buttonClass`, `IconChip` |
| `Input` / `Textarea` / `Select` / `Field` | `rounded-[14px] border-hairline bg-subtle dark:bg-darkSubtle px-3.5 py-2.5 text-[13px] focus:border-tealAccent`; Field label 12px semibold |
| Checkbox | Input native dengan ukuran 18px, warna `--accent`, dan focus ring `--focus-accent`; aturan bersama di `styles/globals.css` |
| `Card` | `bg-surface dark:bg-darkCard rounded-[24px] border shadow-card dark:shadow-cardDark`; `Card.Header` `px-6 py-4 border-b`; `Card.Body` default `p-6` (twMerge menang saat caller kirim `p-0`) |
| `Badge` / `Banner` | ok sage, warn lime, info promo/periwinkle, danger red/danger, neutral subtle; badge `rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold`; banner `rounded-[16px] px-4 py-3` |
| `SegmentedControl` / `Tabs` | pill `rounded-full`, aktif `bg-inkPrimary dark:bg-limeAccent`; Tabs underline hairline |
| `Table` / `DataTable` / `Pagination` | head `text-[11px] font-semibold uppercase tracking-wider text-inkSecondary`, row `divide-y divide-hairline hover:bg-subtle/70`, sel `px-4 py-3`, pagination tombol bulat 28px |
| `PageHeader` | h1 26px bold tracking `-0.025em`, desc 13px inkSecondary |
| `StatCard` | kartu KPI `rounded-[22px] p-5 border shadow-card hover:-translate-y-0.5`, angka 22px bold tabular, pill delta |
| `EmptyState` / `LoadingState` / `ErrorState` / `StatSkeleton` | surface subtle + shimmer kova |
| `SearchInput` / `FilterDropdown` | pill/rounded 14px `bg-subtle`, popover `rounded-[16px] shadow-popover animate-pop` |
| `Thumbnail` | gradasi token kova (teal/lime/periwinkle/softMint), inisial putih |
| `ThemeFab` | FAB bulat `bg-surface dark:bg-darkCard shadow-drawer` |

Untuk navigasi sekunder dari card ke daftar lengkap, gunakan tautan teks **Lihat semua**
di `Card.Header` dengan gaya tombol `ghost` ukuran `sm`, seperti card Booking terbaru.
Hindari tombol penuh atau tombol berbingkai untuk aksi navigasi sekunder tersebut.

Koleksi yang mendukung grid dan list memakai `Card` pembungkus serta `DataTable` dan
`ListCard` bersama, mengikuti halaman Blog. Pencarian, filter, dan toggle tampilan tetap
tersedia pada kedua tampilan. Satu aksi Edit kartu berada di pojok kanan atas; kartu dapat
dibuka melalui area utama tanpa memerlukan footer aksi khusus.

Empty state menggunakan ilustrasi state bersama tanpa ikon tambahan di bawah ilustrasi.

Kolom aksi tabel menggunakan tombol ikon bersama (`DataTable` / `ActionIconButton`)
dengan label aksesibel dan tooltip. Teks nama aksi tidak ditampilkan sebagai label tombol
di dalam kolom; kolom yang menampilkan jenis aksi pada log tetap berupa data biasa.

Unggah gambar menggunakan `DropArea` atau `ImageField` bersama: tampilkan aksi pilih,
petunjuk tarik-lepas, format dan batas ukuran, serta indikator fokus dan drag sesuai tema.
Pemilihan beberapa file hanya diaktifkan pada galeri yang mendukungnya.

Chart di `shared/chart/`: `LineChart`, `BarChart`, `Sparkline`, `DonutChart`, `BarMeter`,
`OccupancyHeatmap`, `ResourceTimeline` — SVG tulis-sendiri memakai token kova
(`--color-tealAccent`, `--color-hairline`, `--color-inkSecondary`, `--color-chart-1..4`).

---

## 6. Auth (prototype SESIFY)

Auth mengikuti `prototype/sesify_cms_auth_prototype.html`. Token dan layout khusus berada di `src/styles/auth.css` dalam `.auth-suite`; dashboard tetap memakai token global.

- Registrasi empat langkah: Akun → Perusahaan → Template → Aktivasi. Header, stepper, enam template, modal preview website, dan ringkasan trial mengikuti prototype. Kategori, zona waktu, template, dan logo pending mengikuti API registrasi.
- Login dan 2FA memakai split 50/50 dengan canvas S-ribbon/slot. Google satu-satunya SSO; Microsoft ditunda. Pilihan Ingat saya menentukan penyimpanan sesi browser.
- Reset produksi: email → OTP enam digit → reset grant → sandi baru. Expiry, cooldown resend, dan error berasal dari server. Route `/reset-password?token=` tetap menerima tautan reset lama.
- TOTP login tidak menerbitkan token sebelum challenge diverifikasi. Kode pemulihan tersedia tanpa tombol resend. `/account/security` untuk semua role menampilkan QR/kunci manual saat enrollment, delapan recovery code sekali tampil, serta disable/regenerasi dengan reauth dan faktor. Mutasi faktor membersihkan token browser.
- Trial default dan promo divalidasi API saat aktivasi. FOUNDING3 dapat memberi 90 hari sesuai kuota; SESIFY20 belum didukung. Promo yang habis menawarkan trial default dengan persetujuan eksplisit sebelum retry.
- Canvas memakai cleanup listener/RAF/timer dan frame statis saat reduced motion. Credential, seed, dan recovery code tidak disimpan dalam draft atau log.

---

## 7. Aturan pakai

- **Pakai token kova** (`bg-surface`, `dark:bg-darkCard`, `text-inkPrimary`, `border-hairline`,
  `dark:border-darkHairline`, `text-inkSecondary`, `bg-subtle`, `dark:bg-darkSubtle`,
  `bg-limeAccent`, `bg-inkPrimary`, `text-tealAccent`, `shadow-card`, `shadow-popover`).
  Jangan hex mentah di `src/app` & `src/shared` (kecuali data visual seperti swatch accent).
- Semua kartu: `rounded-[24px]` (KPI `rounded-[22px]`), border hairline, `shadow-card
  dark:shadow-cardDark`.
- Semua tombol & pill: `rounded-full`. Kontrol form: `rounded-[14px]`.
- Angka berderet: `tabular-nums` / `.font-tabular`. Label UI: `.meta-label` / 10–12px semibold.
- Aksi primer satu per viewport; aksen lime untuk highlight, teal untuk fokus/link/indikator.
- Motion: `animate-page` (page enter), `animate-pop` (popover/dialog), `toast-enter`,
  `shimmer-bg`; easing `--ease-spring`. `prefers-reduced-motion` mematikan animasi dekoratif.
- Scrollbar 6px `#cbd5e1` (light) / `#2d3446` (dark).

**Do**: uji light + dark + 6 accent; pakai `dark:` untuk elemen kova.
**Don't**: gradient text, emoji sebagai ikon, shadow tebal, warna tenant di chrome dashboard,
menulis ulang token baru di luar `tokens.css`.

---

## 8. Changelog

- 2026-12-26: fondasi disamakan persis ke template **kova-admin** — token `@theme` kova
  (canvas/surface/subtle/hairline/ink/limeAccent/tealAccent/promo/sage/authVoid/danger),
  dark mode class `.dark`, accent switcher kova (lime/mint/sky/lavender/peach/rose),
  alias kompatibilitas token lama di `:root`/`.dark` + `@theme inline`, shell sidebar
  260/76 + topbar 64 + CommandPalette, overlay Dialog/SidePanel/Toast kova, auth page kova,
  primitif shared & chart memakai token kova. Lapisan alias untuk halaman `src/app/*`
  akan dihapus setelah migrasi 33 halaman (tahap 2).
- 2026-12-26 (sebelumnya): rebrand hybrid SESIFY/kova-admin (token `--sesify-*`, rail
  248→68, accent lime/mint/teal/sky/rose).
