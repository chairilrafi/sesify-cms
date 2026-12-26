import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { clsx } from "clsx";
import * as React from "react";
import { fetchBooking } from "@/features/bookings/service";
import { fetchSites } from "@/features/site/service";
import { crumbsFor } from "@/layout/nav";
import { homeForRole, type Role, useAuth } from "@/lib/auth";
import { ACCENT_THEMES, useTheme } from "@/lib/theme";
import { IconChevronDown, IconLogout, IconMoon, IconSun } from "@/shared/icons";

const ROLE_LABEL: Record<Role, string> = {
  superadmin: "Superadmin",
  owner: "Owner",
  staff: "Staff",
};

function displayName(email: string): string {
  const local = email.split("@")[0] ?? "";
  return local
    .split(/[._-]/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function initials(email: string): string {
  const name = email.split("@")[0] ?? "";
  return name.slice(0, 2).toUpperCase() || "?";
}

export function Topbar({
  onOpenDrawer,
  onToggleRail,
  onOpenCommand,
}: {
  onOpenDrawer: () => void;
  onToggleRail: () => void;
  railCollapsed: boolean;
  onOpenCommand: () => void;
}) {
  const { user, logout } = useAuth();
  const { resolved, setMode, accent, setAccent } = useTheme();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const role: Role = user?.role ?? "staff";
  const siteEditId = /^\/sites\/([^/]+)\/edit$/.exec(pathname)?.[1];
  const sitesQ = useQuery({
    queryKey: ["sites"],
    queryFn: fetchSites,
    enabled: Boolean(siteEditId),
  });
  const bookingEditId = /^\/bookings\/([^/]+)\/edit$/.exec(pathname)?.[1];
  const bookingQ = useQuery({
    queryKey: ["booking", "tenant", bookingEditId],
    queryFn: () => fetchBooking("tenant", bookingEditId as string),
    enabled: Boolean(bookingEditId),
  });
  const entityName =
    (siteEditId ? sitesQ.data?.find((s) => s.id === siteEditId)?.name : undefined) ??
    (bookingEditId ? (bookingQ.data?.customer_name ?? undefined) : undefined);
  const crumbs = crumbsFor(pathname, role, entityName);
  const groupCrumb = crumbs.length > 1 ? crumbs[0]?.label : undefined;
  const pageCrumb = crumbs[crumbs.length - 1]?.label ?? "Dashboard";

  const [menuOpen, setMenuOpen] = React.useState(false);
  const [accentOpen, setAccentOpen] = React.useState(false);
  const rootRef = React.useRef<HTMLDivElement>(null);
  const accentRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!menuOpen && !accentOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setMenuOpen(false);
      if (!accentRef.current?.contains(e.target as Node)) setAccentOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
        setAccentOpen(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen, accentOpen]);

  return (
    <header className="sticky top-0 z-40 h-16 bg-surface/90 dark:bg-darkCard/90 backdrop-blur-md border-b border-hairline dark:border-darkHairline px-4 sm:px-6 flex items-center justify-between gap-3 transition-colors">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          aria-label="Buka menu"
          onClick={onOpenDrawer}
          className="lg:hidden w-9 h-9 rounded-full bg-subtle dark:bg-darkSubtle flex items-center justify-center shrink-0 text-inkSecondary dark:text-darkSecondary"
        >
          <svg
            aria-hidden="true"
            className="w-4 h-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5"
            />
          </svg>
        </button>
        <button
          type="button"
          aria-label="Toggle sidebar"
          onClick={onToggleRail}
          className="hidden lg:flex w-9 h-9 rounded-full bg-subtle dark:bg-darkSubtle hover:bg-hairline dark:hover:bg-darkHairline items-center justify-center text-inkSecondary dark:text-darkSecondary transition-colors shrink-0"
        >
          <svg
            aria-hidden="true"
            id="sidebarToggleIcon"
            className="w-4 h-4 transition-transform duration-300"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
          </svg>
        </button>
        <div className="flex items-center gap-2 text-[13px] truncate">
          {groupCrumb ? (
            <>
              <span className="text-inkSecondary dark:text-darkSecondary hidden sm:inline">
                {groupCrumb}
              </span>
              <span className="text-inkMuted hidden sm:inline">/</span>
            </>
          ) : null}
          <span className="font-bold truncate text-inkPrimary dark:text-darkInk">{pageCrumb}</span>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        {/* Command Palette Trigger */}
        <button
          type="button"
          onClick={onOpenCommand}
          className="hidden md:flex items-center gap-2.5 bg-subtle dark:bg-darkSubtle border border-hairline dark:border-darkHairline hover:border-inkMuted rounded-full px-3.5 py-1.5 w-[210px] text-left transition-all"
        >
          <svg
            aria-hidden="true"
            className="w-3.5 h-3.5 text-inkSecondary dark:text-darkSecondary shrink-0"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M21 21l-4.35-4.35m0 0A7.5 7.5 0 105.25 5.25a7.5 7.5 0 0011.4 11.4z"
            />
          </svg>
          <span className="flex-1 text-[12.5px] text-inkSecondary dark:text-darkSecondary">
            Cari...
          </span>
          <kbd className="text-[10px] font-bold text-inkSecondary dark:text-darkSecondary bg-surface dark:bg-darkCard border border-hairline dark:border-darkHairline px-1.5 py-0.5 rounded-md">
            ⌘K
          </kbd>
        </button>

        {/* Accent Theme Selector */}
        <div ref={accentRef} className="relative">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setAccentOpen((v) => !v);
            }}
            aria-label="Pilih aksen tema"
            aria-expanded={accentOpen}
            title="Accent theme"
            className="w-9 h-9 rounded-full bg-subtle dark:bg-darkSubtle border border-hairline dark:border-darkHairline hover:border-inkMuted flex items-center justify-center transition-all active:scale-95 shrink-0"
          >
            <span className="w-4 h-4 rounded-full bg-limeAccent ring-2 ring-surface dark:ring-darkCard shadow-xs" />
          </button>

          {accentOpen ? (
            <div className="animate-pop absolute right-0 mt-2 w-[204px] bg-surface dark:bg-darkCard border border-hairline dark:border-darkHairline rounded-[18px] shadow-popover p-2.5 z-50">
              <div className="px-1.5 pb-2 text-[10px] font-bold uppercase tracking-[0.09em] text-inkMuted">
                Accent Theme
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {ACCENT_THEMES.map((item) => {
                  const selected = item.id === accent;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setAccent(item.id);
                        setAccentOpen(false);
                      }}
                      className={clsx(
                        "flex items-center gap-2 px-2.5 py-2 rounded-[12px] text-[12px] font-semibold transition-all",
                        selected
                          ? "bg-subtle dark:bg-darkSubtle ring-1 ring-inkPrimary/20 dark:ring-white/25"
                          : "hover:bg-subtle dark:hover:bg-darkSubtle",
                      )}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full shrink-0 ring-1 ring-black/10"
                        style={{ backgroundColor: item.swatch }}
                      />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}
        </div>

        {/* Light/Dark Toggle */}
        <button
          type="button"
          onClick={() => setMode(resolved === "dark" ? "light" : "dark")}
          aria-label="Toggle theme"
          title={resolved === "dark" ? "Ganti ke tema terang" : "Ganti ke tema gelap"}
          className="w-9 h-9 rounded-full bg-subtle dark:bg-darkSubtle border border-hairline dark:border-darkHairline hover:border-inkMuted flex items-center justify-center text-inkPrimary dark:text-limeAccent transition-all active:scale-95 shrink-0"
        >
          <span className="hidden dark:block">
            <IconSun size={15} />
          </span>
          <span className="block dark:hidden">
            <IconMoon size={15} />
          </span>
        </button>

        {/* Akun */}
        <div ref={rootRef} className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Menu akun"
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            className="flex items-center gap-2 rounded-full bg-subtle dark:bg-darkSubtle border border-hairline dark:border-darkHairline hover:border-inkMuted py-1 pl-1 pr-2 transition-all active:scale-[0.98]"
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sageCard dark:bg-sageDark text-sageInk dark:text-sageInkDark text-[10px] font-bold">
              {initials(user?.email ?? "")}
            </span>
            <span className="hidden max-w-[120px] truncate text-[12.5px] font-semibold text-inkPrimary dark:text-darkInk sm:block">
              {user?.email ? displayName(user.email) : "—"}
            </span>
            <span className="text-inkSecondary dark:text-darkSecondary" aria-hidden="true">
              <IconChevronDown size={13} />
            </span>
          </button>

          {menuOpen ? (
            <div
              role="menu"
              className="animate-pop absolute right-0 mt-2 z-50 w-[232px] overflow-hidden rounded-[16px] border border-hairline dark:border-darkHairline bg-surface dark:bg-darkCard shadow-popover"
            >
              <div className="border-b border-hairline dark:border-darkHairline px-3.5 py-3">
                <p className="truncate text-[12.5px] font-bold text-inkPrimary dark:text-darkInk">
                  {user?.email ?? "—"}
                </p>
                <p className="mt-0.5 text-[11px] text-inkSecondary dark:text-darkSecondary">
                  {ROLE_LABEL[role]}
                  {user?.site_id ? ` · ${user.site_id.slice(0, 8)}` : " · Semua site"}
                </p>
              </div>
              <div className="p-1.5">
                <Link
                  to={homeForRole(role)}
                  onClick={() => setMenuOpen(false)}
                  className="flex w-full items-center rounded-[10px] px-3 py-2 text-[12.5px] font-medium text-inkPrimary dark:text-darkInk hover:bg-subtle dark:hover:bg-darkSubtle"
                >
                  Beranda
                </Link>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    logout();
                    void navigate({ to: "/login" });
                  }}
                  className="flex w-full items-center gap-2 rounded-[10px] px-3 py-2 text-left text-[12.5px] font-medium text-danger hover:bg-red-50 dark:hover:bg-red-950/40"
                >
                  <IconLogout size={14} />
                  Keluar
                </button>
              </div>
            </div>
          ) : null}
        </div>

        {role === "owner" ? (
          <Link
            to="/bookings/new"
            className="bg-inkPrimary dark:bg-limeAccent text-white dark:text-inkPrimary text-[12.5px] font-semibold px-4 py-2 rounded-full transition-all active:scale-95 shrink-0"
          >
            + Booking
          </Link>
        ) : role === "superadmin" ? (
          <Link
            to="/console/tenants"
            className="bg-inkPrimary dark:bg-limeAccent text-white dark:text-inkPrimary text-[12.5px] font-semibold px-4 py-2 rounded-full transition-all active:scale-95 shrink-0"
          >
            + Tenant
          </Link>
        ) : null}
      </div>
    </header>
  );
}
