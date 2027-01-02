import type { LinkProps } from "@tanstack/react-router";
import type * as React from "react";
import type { Role } from "@/lib/auth";
import {
  IconBook,
  IconBuilding,
  IconCalendar,
  IconCard,
  IconClock,
  IconGlobe,
  IconGrid,
  IconHelpCircle,
  IconHistory,
  IconImage,
  IconLayers,
  IconLink,
  IconOverview,
  IconPackage,
  IconPalette,
  IconPrinter,
  IconScan,
  IconSettings,
  IconShield,
  IconSliders,
  IconTag,
  IconTenants,
  IconTicket,
  IconTrendUp,
  IconUsers,
  IconWallet,
} from "@/shared/icons";

export interface NavChildItem {
  to: string;
  label: string;
  icon?: React.ReactNode;
  search?: Record<string, string>;
}

export interface NavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
  search?: Record<string, string>;
  children?: NavChildItem[];
}

export interface NavGroup {
  label?: string;
  items: NavItem[];
}

/** Satu sumber kebenaran navigasi — dipakai sidebar dan breadcrumb topbar. */
export const NAV: Record<Role, NavGroup[]> = {
  superadmin: [
    {
      items: [
        { to: "/console/overview", label: "Home", icon: <IconOverview /> },
        { to: "/console/tenants", label: "Tenants", icon: <IconTenants /> },
        { to: "/console/templates", label: "Template", icon: <IconGrid /> },
        { to: "/console/plans", label: "Paket & Harga", icon: <IconPackage /> },
        { to: "/console/subscriptions", label: "Langganan", icon: <IconCard /> },
        { to: "/console/platform-settings", label: "Billing & Trial", icon: <IconSliders /> },
        { to: "/console/posts", label: "Blog", icon: <IconBook /> },
        { to: "/console/banners", label: "Banner", icon: <IconImage /> },
        { to: "/console/email-templates", label: "Email Template", icon: <IconBook /> },
        { to: "/console/bookings", label: "Booking", icon: <IconTicket /> },
        { to: "/console/payouts", label: "Payout", icon: <IconWallet /> },
        { to: "/console/domains", label: "Domain", icon: <IconGlobe /> },
        { to: "/console/users", label: "Users", icon: <IconUsers /> },
        { to: "/console/audit", label: "Audit", icon: <IconHistory /> },
        { to: "/console/settings", label: "Pengaturan", icon: <IconSettings /> },
      ],
    },
  ],
  owner: [
    {
      label: "Utama",
      items: [
        { to: "/overview", label: "Home", icon: <IconOverview /> },
        { to: "/calendar", label: "Kalender", icon: <IconCalendar /> },
        { to: "/bookings", label: "Booking", icon: <IconTicket /> },
        { to: "/analytics", label: "Analitik", icon: <IconTrendUp /> },
      ],
    },
    {
      label: "Venue & Layanan",
      items: [
        { to: "/sites", label: "Cabang", icon: <IconBuilding /> },
        { to: "/resources", label: "Lapangan / Unit", icon: <IconSliders /> },
        {
          to: "/addons",
          label: "Add-ons & Harga",
          icon: <IconLayers />,
          children: [
            { to: "/addons", label: "Add-ons", icon: <IconLayers size={14} /> },
            { to: "/pricing-rules", label: "Harga Dinamis", icon: <IconTrendUp size={14} /> },
          ],
        },
        { to: "/instructors/master", label: "Instruktur", icon: <IconUsers /> },
      ],
    },
    {
      label: "Pelanggan & Keuangan",
      items: [
        { to: "/customers", label: "Pelanggan & Member", icon: <IconUsers /> },
        {
          to: "/promos",
          label: "Promo & Paket",
          icon: <IconTag />,
          children: [
            { to: "/promos", label: "Promo", icon: <IconTag size={14} /> },
            { to: "/packages", label: "Paket", icon: <IconPackage size={14} /> },
          ],
        },
        {
          to: "/payment",
          label: "Pembayaran & Invoice",
          icon: <IconCard />,
          children: [
            { to: "/payment", label: "Pembayaran", icon: <IconCard size={14} /> },
            { to: "/invoices", label: "Invoice", icon: <IconPrinter size={14} /> },
          ],
        },
      ],
    },
    {
      label: "Website & Promosi",
      items: [
        {
          to: "/content",
          label: "Website Booking",
          icon: <IconPalette />,
          children: [
            {
              to: "/content",
              label: "Tampilan & Hero",
              icon: <IconPalette size={14} />,
              search: { section: "tema" },
            },
            { to: "/facilities", label: "Fasilitas", icon: <IconLayers size={14} /> },
            { to: "/instructors", label: "Instruktur Web", icon: <IconUsers size={14} /> },
            {
              to: "/content",
              label: "Kelas",
              icon: <IconClock size={14} />,
              search: { section: "kelas" },
            },
            {
              to: "/content",
              label: "Galeri",
              icon: <IconImage size={14} />,
              search: { section: "galeri" },
            },
            {
              to: "/content",
              label: "FAQ",
              icon: <IconHelpCircle size={14} />,
              search: { section: "faq" },
            },
            {
              to: "/content",
              label: "SEO",
              icon: <IconGlobe size={14} />,
              search: { section: "seo" },
            },
            {
              to: "/content",
              label: "Kebijakan",
              icon: <IconShield size={14} />,
              search: { section: "kebijakan" },
            },
            {
              to: "/content",
              label: "Panduan pemula",
              icon: <IconBook size={14} />,
              search: { section: "panduan_pemula" },
            },
          ],
        },
        {
          to: "/open-matches",
          label: "Komunitas & Event",
          icon: <IconCalendar />,
          children: [
            { to: "/open-matches", label: "Open Match", icon: <IconUsers size={14} /> },
            { to: "/events", label: "Event & Turnamen", icon: <IconCalendar size={14} /> },
            { to: "/reviews", label: "Ulasan", icon: <IconTicket size={14} /> },
          ],
        },
        {
          to: "/posts",
          label: "Konten & Promosi",
          icon: <IconBook />,
          children: [
            { to: "/posts", label: "Blog & Artikel", icon: <IconBook size={14} /> },
            { to: "/banners", label: "Banner & Info", icon: <IconImage size={14} /> },
            { to: "/share-qr", label: "Poster QR", icon: <IconScan size={14} /> },
            { to: "/domains", label: "Domain", icon: <IconLink size={14} /> },
          ],
        },
      ],
    },
    {
      label: "Pengaturan",
      items: [
        {
          to: "/users",
          label: "Tim & Akun",
          icon: <IconUsers />,
          children: [
            { to: "/users", label: "Tim & Staf", icon: <IconUsers size={14} /> },
            { to: "/billing", label: "Langganan", icon: <IconCard size={14} /> },
            { to: "/webhooks", label: "Webhook", icon: <IconLink size={14} /> },
          ],
        },
        { to: "/settings", label: "Pengaturan", icon: <IconSettings /> },
      ],
    },
  ],
  staff: [
    {
      items: [
        { to: "/staff/today", label: "Home", icon: <IconOverview /> },
        { to: "/staff/analytics", label: "Analitik", icon: <IconTrendUp /> },
        { to: "/staff/calendar", label: "Kalender", icon: <IconCalendar /> },
        { to: "/pricing-rules", label: "Harga Dinamis", icon: <IconTrendUp /> },
        { to: "/staff/checkin", label: "Check-in", icon: <IconScan /> },
      ],
    },
  ],
};

export interface Crumb {
  label: string;
  to?: LinkProps["to"];
}

/**
 * Breadcrumb dari pathname, memakai label nav agar konsisten dengan sidebar.
 * Segmen area (`console`/`staff`) sengaja tidak ditampilkan karena konstan di
 * setiap halaman dan hanya menambah kebisingan. Path owner ada di root level,
 * jadi bisa hanya satu segmen.
 */
export function crumbsFor(pathname: string, role: Role, siteName?: string): Crumb[] {
  const segments = pathname.split("/").filter(Boolean);
  if (!segments.length) return [];

  const path = `/${segments.join("/")}`;
  const items = (NAV[role] ?? []).flatMap((g) =>
    g.items.flatMap((it) =>
      it.children?.length
        ? it.children.map((child) => ({ to: child.to, label: child.label, group: g.label }))
        : [{ to: it.to, label: it.label, group: g.label }],
    ),
  );
  // Cocokkan path persis, atau path induk (mis. /bookings/<id> → /bookings).
  const match =
    items.find((it) => it.to === path) ?? items.find((it) => path.startsWith(`${it.to}/`));
  if (!match) return [];

  const crumbs: Crumb[] = [];
  if (match.group && match.group !== match.label) crumbs.push({ label: match.group });
  crumbs.push({ label: match.label, to: match.to as LinkProps["to"] });
  // Halaman detail: tambahkan segmen id agar pengguna tahu posisinya.
  const extra = segments.slice(match.to.split("/").filter(Boolean).length);
  const last = extra[extra.length - 1];
  if (last === "new") {
    crumbs.push({ label: "Create" });
  } else if (last === "edit") {
    // Nama entitas diambil dari data list; sementara memuat, pakai id pendek.
    crumbs.push({ label: siteName || extra[0].slice(0, 8) }, { label: "Edit" });
  } else if (extra.length) {
    crumbs.push({ label: siteName || extra[0].slice(0, 8) });
  }
  return crumbs;
}
