import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import * as React from "react";
import { fetchBooking } from "@/features/bookings/service";
import { fetchSites } from "@/features/site/service";
import { crumbsFor } from "@/layout/nav";
import { homeForRole, type Role, useAuth } from "@/lib/auth";
import { useTheme } from "@/lib/theme";
import { Avatar } from "@/shared/Avatar";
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
  const { resolved, setMode } = useTheme();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const role: Role = user?.role ?? "staff";
  const siteEditId = /^\/sites\/([^/]+)(?:\/edit)?$/.exec(pathname)?.[1];
  const sitesQ = useQuery({
    queryKey: ["sites"],
    queryFn: fetchSites,
    enabled: Boolean(siteEditId && siteEditId !== "new"),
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

  const [menuOpen, setMenuOpen] = React.useState(false);
  const rootRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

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
          {crumbs.length ? (
            crumbs.map((crumb, index) => (
              <React.Fragment key={`${crumb.label}-${index}`}>
                {index > 0 ? (
                  <span
                    className={
                      index === 1 && !crumbs[0]?.to
                        ? "hidden text-inkMuted sm:inline"
                        : "text-inkMuted"
                    }
                  >
                    /
                  </span>
                ) : null}
                {crumb.to && index < crumbs.length - 1 ? (
                  <Link
                    to={crumb.to}
                    className="shrink-0 text-inkSecondary hover:text-inkPrimary dark:text-darkSecondary dark:hover:text-darkInk"
                  >
                    {crumb.label}
                  </Link>
                ) : (
                  <span
                    className={
                      index === crumbs.length - 1
                        ? "truncate font-bold text-inkPrimary dark:text-darkInk"
                        : "hidden shrink-0 text-inkSecondary sm:inline dark:text-darkSecondary"
                    }
                  >
                    {crumb.label}
                  </span>
                )}
              </React.Fragment>
            ))
          ) : (
            <span className="font-bold">Dashboard</span>
          )}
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
            <Avatar
              email={user?.email}
              src={user?.avatar_url}
              size="xs"
              className="h-7 w-7 text-[10px]"
            />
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
                <Link
                  to="/account/security"
                  onClick={() => setMenuOpen(false)}
                  className="flex w-full items-center rounded-[10px] px-3 py-2 text-[12.5px] font-medium text-inkPrimary hover:bg-subtle dark:text-darkInk dark:hover:bg-darkSubtle"
                >
                  Keamanan akun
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
      </div>
    </header>
  );
}
