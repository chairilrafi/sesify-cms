# Modul sesify-cms

Satu file per modul fitur. Setiap file memetakan **route → berkas sumber →
endpoint → field**, agar perubahan kontrak `sesify-api` bisa dilacak dampaknya
di dashboard. Pola halaman: `src/app/<Nama>Page.tsx`; service API dipisah di
`src/features/<modul>/service.ts` bila modul cukup besar, atau inline `api.get`
untuk halaman ramping.

| Modul | Route utama | Role | Doc |
| --- | --- | --- | --- |
| Auth & sesi | `/login`, `/register` | publik | [module-auth.md](./module-auth.md) |
| Onboarding mandiri | `/onboarding` | owner | [module-onboarding.md](./module-onboarding.md) |
| Tenant | `/console/tenants` | superadmin | [module-tenant.md](./module-tenant.md) |
| Template | `/console/templates` | superadmin | [module-template.md](./module-template.md) |
| Site (cabang) | `/sites` | owner | [module-site.md](./module-site.md) |
| Resource | `/resources` | owner | [module-resource.md](./module-resource.md) |
| Fasilitas | `/facilities` | owner | [module-content-theme.md](./module-content-theme.md) |
| Instruktur | `/instructors` | owner | [module-content-theme.md](./module-content-theme.md) |
| Add-ons & sewa alat | `/addons` | owner | [module-addon.md](./module-addon.md) |
| Slot & jadwal | `/calendar` | owner/staff | [module-slot.md](./module-slot.md) |
| Booking | `/bookings`, `/bookings/new`, `/bookings/$id/edit`, `/console/bookings`, `/staff/*` | semua | [module-booking.md](./module-booking.md) |
| Konten & tema | `/content` | owner | [module-content-theme.md](./module-content-theme.md) |
| Domain | `/domains`, `/console/domains` | owner/superadmin | [module-domain.md](./module-domain.md) |
| Users | `/users`, `/console/users` | owner/superadmin | [module-users.md](./module-users.md) |
| Payment | `/payment`, `/console/payouts` | owner/superadmin | [module-payment.md](./module-payment.md) |
| Invoice & Pajak | `/invoices`, `/payment` | owner | [module-invoice.md](./module-invoice.md) |
| Harga Dinamis & Peak-Hour | `/pricing-rules` | owner / staff | [module-pricing.md](./module-pricing.md) |
| Promo | `/promos` | owner | [module-promo.md](./module-promo.md) |
| Membership | `/packages` | owner | [module-membership.md](./module-membership.md) |
| Stats | `/overview`, `/console/overview` | owner/superadmin | [module-stats.md](./module-stats.md) |
| Settings | `/settings`, `/console/settings` | owner/superadmin | [module-settings.md](./module-settings.md) |
| Audit | `/console/audit` | superadmin | [module-audit.md](./module-audit.md) |
| Master Paket & Harga | `/console/plans` | superadmin | [module-plan.md](./module-plan.md) |
| Langganan & Billing | `/billing`, `/console/subscriptions` | owner/superadmin | [module-subscription.md](./module-subscription.md) |
| Master Instruktur | `/instructors/master` | owner | [module-instructor-master.md](./module-instructor-master.md) |
| Blog & Artikel | `/posts`, `/console/posts` | owner/superadmin | — |
| Banner & Announcement | `/banners`, `/console/banners` | owner/superadmin | [module-banner.md](module-banner.md) |
| Moderasi Ulasan | `/reviews` | owner | — |
| Poster QR Booking | `/share-qr` | owner | — |
| Event & Turnamen | `/events`, `/events/new`, `/events/$id/edit` | owner | — |
| Member (CRM) | `/customers` | owner | — |
| Outbound Webhook | `/webhooks` | owner | — |
| Analitik Okupansi & Coach | `/analytics`, `/staff/analytics` | owner, staff | — |
| Email Template (console) | `/console/email-templates` | superadmin | — |
| Staff operasional | `/staff/today`, `/staff/checkin`, `/staff/calendar` | staff | [module-staff.md](./module-staff.md) |

## Konvensi

- **Envelope**: `api` (axios) meng-unwrap `{data}` sekali; halaman menerima
  payload mentah. List menerima `{items}` atau array (`asItems`).
- **Uang**: integer rupiah. **Waktu**: ISO-8601/RFC3339.
- **Auth**: JWT di `localStorage`; guard `beforeLoad` per area role.
- **Mock**: `src/mock/{data,handlers,adapter}.ts` menjawab URL identik;
  opt-in (`VITE_USE_MOCK === "true"`); default mati → API asli.
- **URL API**: tanpa trailing slash (`/api/tenant/v1/sites`, bukan
  `/api/tenant/v1/sites/`); detail di `docs/ARCHITECTURE.md`.

## Changelog

- 2026-12-29: modul `pricing` (`/pricing-rules`, Kaneo #176) untuk aturan harga dinamis, peak-hour, tanggal spesial, dan simulator cek harga.
- 2026-12-29: indeks dilengkapi halaman baru (`plan`, `subscription`, `/instructors/master`, `/posts` + `/console/posts`, `/banners` + `/console/banners`, `/reviews`, `/share-qr`).
- 2026-12-27: modul `template` (`/console/templates`); katalog template tenant + lock plan di `/content`; `plan` tenant di `/console/tenants`.
- 2026-12-27: index dilengkapi — halaman `/facilities` & `/instructors` (editor section `fasilitas`/`instruktur`).
- 2026-12-26: style disamakan persis ke SSOT kova-admin: token kova (`@theme`), dark class `.dark`, accent switcher kova, sidebar 260/76 + topbar 64 + Command Palette, auth split kova, overlay (dialog/sidepanel/toast) & primitif shared/chart kova. Route & logika halaman tetap.
- 2026-12-26: rebrand `sesify-cms` + desain hybrid SESIFY/kova-admin (token `--sesify-*`, accent switcher, shell/topbar/auth/komponen shared baru). Route & fitur tetap.
- 2026-12-26: modul `addon`; membership/payment/booking Fase B.
- 2026-12-17: standarisasi visual semua halaman: SSOT tabel (`Tr`/`Table`/`DataTable`), aksi baris `HoverActions`, toolbar `ListToolbar`/`SearchInput`, shell form/detail `max-w-[1000px]` (lihat `DESIGN.md` §10.1).
- 2026-12-16: komponen shared `DateCalendar`; route booking create/edit.
- 2026-12-15: modul `onboarding` (wizard 4 langkah, banner overview, guard
  bundle mock via `npm run check:bundle`).

- 2026-12-14: tetapkan konvensi URL API tanpa trailing slash
  (`docs/ARCHITECTURE.md`); audit `src/` bersih, tidak ada kode yang diubah.
- 2026-09-19: dokumentasi modul lengkap (16 modul).
