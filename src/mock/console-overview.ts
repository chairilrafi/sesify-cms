import type { Booking, BookingStatus, Tenant } from "@/mock/data";

const DAY = 86_400_000;
const WIB = 7 * 60 * 60 * 1000;
const dayKey = (time: number) => new Date(time + WIB).toISOString().slice(0, 10);
const inWib = (time: number) => `${new Date(time + WIB).toISOString().slice(0, 19)}+07:00`;
const paid = (booking: Booking) => booking.status === "paid" || booking.status === "checked_in";

export function consoleOverview(
  tenants: Tenant[],
  bookings: Booking[],
  days: 7 | 30 | 90,
  now: number,
) {
  const today = Math.floor((now + WIB) / DAY) * DAY - WIB;
  const from = today - (days - 1) * DAY;
  const filtered = bookings.filter((booking) => {
    const created = new Date(booking.created_at).getTime();
    return created >= from && created < now;
  });
  const statuses: Record<BookingStatus, number> = {
    held: 0,
    pending: 0,
    paid: 0,
    checked_in: 0,
    cancelled: 0,
    no_show: 0,
  };
  for (const booking of filtered) statuses[booking.status] += 1;
  const value = (list: Booking[]) =>
    list.filter(paid).reduce((total, booking) => total + booking.total, 0);
  return {
    range: { from: inWib(from), to: inWib(now), timezone: "Asia/Jakarta" },
    tenants: {
      total: tenants.length,
      active: tenants.filter((tenant) => tenant.status === "active").length,
      trial: tenants.filter((tenant) => tenant.status === "trial").length,
      suspended: tenants.filter((tenant) => tenant.status === "suspended").length,
    },
    bookings: {
      total: filtered.length,
      paid_created_today: filtered.filter(
        (booking) => paid(booking) && new Date(booking.created_at).getTime() >= today,
      ).length,
      status: statuses,
    },
    booking_value: value(filtered),
    trend: Array.from({ length: days }, (_, index) => {
      const date = dayKey(from + index * DAY);
      const items = filtered.filter(
        (booking) => dayKey(new Date(booking.created_at).getTime()) === date,
      );
      return { date, bookings: items.length, booking_value: value(items) };
    }),
    top_tenants: tenants
      .map((tenant) => {
        const items = filtered.filter((booking) => booking.tenant_id === tenant.id);
        return {
          tenant_id: tenant.id,
          name: tenant.name,
          bookings: items.length,
          booking_value: value(items),
        };
      })
      .filter((tenant) => tenant.bookings > 0)
      .sort((a, b) => b.bookings - a.bookings || a.tenant_id.localeCompare(b.tenant_id))
      .slice(0, 5),
  };
}

export function consoleRecent(tenants: Tenant[], bookings: Booking[]) {
  const names = new Map(tenants.map((tenant) => [tenant.id, tenant.name]));
  return [...bookings]
    .sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id))
    .slice(0, 6)
    .map(({ id, tenant_id, status, total, created_at }) => ({
      id,
      tenant_id,
      tenant_name: names.get(tenant_id) ?? null,
      status,
      total,
      created_at,
    }));
}
