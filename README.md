# SESIFY CMS

1 dashboard React role-based untuk SESIFY (pola `ametis-crm-react`).

- Stack: Vite + React 19 + TypeScript + Tailwind 4 + TanStack Router/Query/Table + axios + biome.
- API base: `VITE_API_URL` (default `http://localhost:3110`).
- Auth: `POST /auth/login` -> JWT `{role, tenant_id, site_id}` + refresh. Superadmin impersonate via header `X-Tenant-ID`.

## Menu by role

- superadmin: Tenants, Semua Booking (+ Trials, Domains via halaman Tenants/Domains)
- owner: Overview, Sites, Resources, Slots, Bookings+QR, Konten & Theme, Domains
- staff: Jadwal hari ini, Check-in
- customer: TIDAK pakai dashboard (landing + QR/WA saja)

## Dev

```bash
npm install
npm run dev        # :3111
npm run typecheck  # tsc --noEmit
npm run lint
npm run build
```

## Docker

```bash
docker compose up -d --build
# http://127.0.0.1:3111 ; /api/* diproxy ke sesify-api:3110
```
