import { Link, Outlet, useRouterState } from "@tanstack/react-router";
import * as React from "react";
import { useWebsiteReadiness } from "@/features/content/WebsiteReadiness";
import { CommandPalette } from "@/layout/CommandPalette";
import { NAV, type NavGroup, type NavItem } from "@/layout/nav";
import { Topbar } from "@/layout/Topbar";
import { homeForRole, type Role, useAuth } from "@/lib/auth";
import { useTheme } from "@/lib/theme";
import { usePersistentFlag } from "@/lib/ui-state";
import { Banner } from "@/shared/Banner";
import { IconMoon, IconSun } from "@/shared/icons";
import { LogoMark } from "@/shared/Logo";

const RAIL_KEY = "sesify.rail.collapsed";

function navItemClass(active: boolean, justifyBetween = false) {
  return `sb-item w-full flex items-center ${justifyBetween ? "justify-between" : "gap-3"} px-3 py-2 rounded-full text-[13px] font-medium transition-all ${
    active
      ? "bg-inkPrimary dark:bg-limeAccent text-white dark:text-inkPrimary"
      : "text-inkSecondary dark:text-darkSecondary hover:bg-subtle dark:hover:bg-darkSubtle hover:text-inkPrimary dark:hover:text-white"
  }`;
}

function displayName(email: string): string {
  const local = email.split("@")[0] ?? "";
  return (
    local
      .split(/[._-]/)
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" ") || email
  );
}

function initials(email: string): string {
  const name = email.split("@")[0] ?? "";
  return name.slice(0, 2).toUpperCase() || "?";
}

const ROLE_LABEL: Record<Role, string> = {
  superadmin: "Superadmin",
  owner: "Owner",
  staff: "Staff",
};

export function AppLayout() {
  const { user, isReadOnly } = useAuth();
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [cmdOpen, setCmdOpen] = React.useState(false);
  const [collapsed, setCollapsed] = usePersistentFlag(RAIL_KEY, false);

  React.useEffect(() => {
    document.body.classList.toggle("sidebar-collapsed", collapsed);
    return () => document.body.classList.remove("sidebar-collapsed");
  }, [collapsed]);

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen(true);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  const role: Role = user?.role ?? "staff";
  const groups = NAV[role] ?? [];
  const readiness = useWebsiteReadiness(role === "owner");
  const badges = React.useMemo<Record<string, number>>(() => {
    const map: Record<string, number> = {};
    if (readiness.remaining > 0) map["/content"] = readiness.remaining;
    return map;
  }, [readiness.remaining]);

  const closeMobile = React.useCallback(() => setDrawerOpen(false), []);

  return (
    <div className="flex min-h-screen w-full bg-canvas dark:bg-darkCanvas">
      <div
        onClick={closeMobile}
        aria-hidden="true"
        className={`fixed inset-0 bg-black/45 backdrop-blur-[1px] z-40 lg:hidden ${
          drawerOpen ? "" : "hidden"
        }`}
      />

      <aside
        aria-label="Primary Navigation"
        className={`sidebar-shell fixed lg:sticky top-0 left-0 z-50 lg:z-30 h-screen w-[260px] bg-surface dark:bg-darkCard border-r border-hairline dark:border-darkHairline flex flex-col justify-between shrink-0 ${
          drawerOpen ? "translate-x-0" : "-translate-x-full"
        } lg:translate-x-0`}
      >
        {/* Top Brand Header */}
        <div className="h-16 px-4 flex items-center justify-between border-b border-hairline dark:border-darkHairline shrink-0">
          <Link
            to={homeForRole(role)}
            onClick={closeMobile}
            className="flex items-center gap-2.5 min-w-0 focus:outline-none"
          >
            <div className="w-9 h-9 rounded-full bg-inkPrimary dark:bg-limeAccent text-white dark:text-inkPrimary flex items-center justify-center shrink-0 transition-colors">
              <LogoMark size={16} />
            </div>
            <div className="sb-text text-left">
              <div className="text-[15px] font-bold tracking-[-0.02em] leading-tight">SESIFY</div>
              <div className="text-[9.5px] font-semibold uppercase tracking-[0.09em] text-inkSecondary dark:text-darkSecondary">
                BOOKING CMS
              </div>
            </div>
          </Link>
          <button
            type="button"
            aria-label="Tutup menu"
            onClick={closeMobile}
            className="lg:hidden w-8 h-8 rounded-full hover:bg-subtle dark:hover:bg-darkSubtle flex items-center justify-center text-inkSecondary dark:text-darkSecondary"
          >
            <svg
              aria-hidden="true"
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Scrollable Navigation Tree */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {groups.map((group, gi) => (
            <NavGroupBlock
              key={group.label ?? gi}
              group={group}
              badges={badges}
              collapsed={collapsed}
              onExpand={() => setCollapsed(false)}
              onNavigate={closeMobile}
            />
          ))}
        </nav>

        {/* Pinned Sidebar Footer */}
        <div className="p-3 space-y-2.5 border-t border-hairline dark:border-darkHairline shrink-0">
          {role === "owner" ? (
            <>
              <div className="promo-expanded bg-promoLight dark:bg-promoDark rounded-[18px] p-3.5 border border-promoBorder dark:border-promoBorderDark transition-all">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-2.5 h-2.5 rounded-full bg-tealAccent shrink-0" />
                    <span className="text-[12.5px] font-bold truncate">Website siap go-live</span>
                  </div>
                  <span className="bg-limeAccent text-inkPrimary text-[10px] font-bold px-2 py-0.5 rounded-full tabular-nums shrink-0">
                    {readiness.remaining > 0 ? `${readiness.remaining} langkah` : "Siap"}
                  </span>
                </div>
                <p className="mt-1.5 text-[11px] text-inkSecondary dark:text-darkSecondary leading-snug">
                  {readiness.remaining > 0
                    ? "Lengkapi konten website booking agar siap terbit."
                    : "Semua langkah konten website sudah lengkap."}
                </p>
                <Link
                  to="/content"
                  onClick={closeMobile}
                  className="mt-2.5 block text-center w-full py-1.5 rounded-full bg-inkPrimary dark:bg-white text-white dark:text-inkPrimary text-[11.5px] font-semibold hover:opacity-90 transition-opacity"
                >
                  Lengkapi
                </Link>
              </div>
              <Link
                to="/content"
                onClick={closeMobile}
                title="Website siap go-live"
                data-tooltip="Website"
                className="promo-collapsed sb-item hidden w-11 h-11 mx-auto rounded-2xl bg-promoLight dark:bg-promoDark border border-promoBorder dark:border-promoBorderDark items-center justify-center hover:scale-105 transition-transform"
              >
                <span className="w-2.5 h-2.5 rounded-full bg-tealAccent" />
              </Link>
            </>
          ) : null}

          <ThemeQuickToggle />

          <SidebarUserCard />
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        <Topbar
          onOpenDrawer={() => setDrawerOpen(true)}
          onToggleRail={() => setCollapsed(!collapsed)}
          railCollapsed={collapsed}
          onOpenCommand={() => setCmdOpen(true)}
        />

        <main className="animate-page flex-1 p-4 sm:p-6 lg:p-7 max-w-[1440px] w-full mx-auto">
          {isReadOnly ? (
            <Banner
              tone="warn"
              className="mb-4"
              title="Masa demo habis — mode baca saja. Hubungi admin untuk mengaktifkan."
            />
          ) : null}
          <Outlet />
        </main>
      </div>

      <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} role={role} />
    </div>
  );
}

function NavGroupBlock({
  group,
  badges,
  collapsed,
  onExpand,
  onNavigate,
}: {
  group: NavGroup;
  badges: Record<string, number>;
  collapsed: boolean;
  onExpand: () => void;
  onNavigate: () => void;
}) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const searchStr = useRouterState({ select: (s) => s.location.searchStr });
  const currentSection = React.useMemo(
    () => new URLSearchParams(searchStr).get("section"),
    [searchStr],
  );
  const label = group.label ?? "Workspace";

  return (
    <div>
      <div className="sb-section px-3 mb-2 text-[10px] font-semibold uppercase tracking-[0.09em] text-inkMuted dark:text-slate-500">
        {label}
      </div>
      <ul className="space-y-1">
        {group.items.map((it) => (
          <li key={`${it.to}-${it.label}`}>
            {it.children?.length ? (
              <NavParentItem
                item={it}
                groupLabel={label}
                pathname={pathname}
                currentSection={currentSection}
                badge={badges[it.to]}
                collapsed={collapsed}
                onExpand={onExpand}
                onNavigate={onNavigate}
              />
            ) : (
              <NavLinkItem
                item={it}
                pathname={pathname}
                currentSection={currentSection}
                badge={badges[it.to]}
                onNavigate={onNavigate}
              />
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function isItemActive(item: NavItem, pathname: string, currentSection: string | null): boolean {
  if (item.search?.section) {
    return pathname === item.to && currentSection === item.search.section;
  }
  if (pathname === item.to) return true;
  if (item.to === "/content") return false;
  return pathname.startsWith(`${item.to}/`);
}

function NavLinkItem({
  item,
  pathname,
  currentSection,
  badge,
  onNavigate,
}: {
  item: NavItem;
  pathname: string;
  currentSection: string | null;
  badge?: number;
  onNavigate: () => void;
}) {
  const active = isItemActive(item, pathname, currentSection);
  return (
    <Link
      to={item.to}
      search={item.search}
      onClick={onNavigate}
      data-tooltip={item.label}
      className={navItemClass(active, Boolean(badge && badge > 0))}
    >
      {badge && badge > 0 ? (
        <>
          <span className="flex items-center gap-3 min-w-0">
            <span className="w-[17px] h-[17px] shrink-0 flex items-center justify-center [&_svg]:w-full [&_svg]:h-full">
              {item.icon}
            </span>
            <span className="sb-text truncate">{item.label}</span>
          </span>
          <span className="sb-badge text-[10px] font-bold px-2 py-0.5 rounded-full bg-limeAccent text-inkPrimary tabular-nums">
            {badge}
          </span>
        </>
      ) : (
        <>
          <span className="w-[17px] h-[17px] shrink-0 flex items-center justify-center [&_svg]:w-full [&_svg]:h-full">
            {item.icon}
          </span>
          <span className="sb-text truncate">{item.label}</span>
        </>
      )}
    </Link>
  );
}

function NavParentItem({
  item,
  groupLabel,
  pathname,
  currentSection,
  badge,
  collapsed,
  onExpand,
  onNavigate,
}: {
  item: NavItem;
  groupLabel: string;
  pathname: string;
  currentSection: string | null;
  badge?: number;
  collapsed: boolean;
  onExpand: () => void;
  onNavigate: () => void;
}) {
  const childSections = React.useMemo(
    () =>
      new Set(
        (item.children ?? []).map((c) => c.search?.section).filter((s): s is string => Boolean(s)),
      ),
    [item.children],
  );
  const isActiveRoute =
    (pathname === item.to || pathname.startsWith(`${item.to}/`)) &&
    (!currentSection || childSections.has(currentSection));
  const [open, setOpen] = React.useState(isActiveRoute);

  React.useEffect(() => {
    if (isActiveRoute) setOpen(true);
  }, [isActiveRoute]);

  return (
    <div>
      <button
        type="button"
        data-tooltip={item.label}
        aria-expanded={open}
        onClick={() => {
          if (collapsed) onExpand();
          if (!collapsed) setOpen((v) => !v);
        }}
        className={navItemClass(isActiveRoute, true)}
      >
        <span className="flex items-center gap-3 min-w-0">
          <span className="w-[17px] h-[17px] shrink-0 flex items-center justify-center [&_svg]:w-full [&_svg]:h-full">
            {item.icon}
          </span>
          <span className="sb-text truncate">{item.label}</span>
        </span>
        <span className="sb-badge flex items-center gap-1.5">
          {badge && badge > 0 ? (
            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-limeAccent text-inkPrimary tabular-nums">
              +{badge}
            </span>
          ) : null}
          <svg
            aria-hidden="true"
            className={`sb-chevron w-3.5 h-3.5 transition-transform duration-300 ${open ? "rotate-180" : ""}`}
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
          </svg>
        </span>
      </button>
      <div className={`sb-children mt-1 ${open ? "" : "is-closed"}`}>
        <div className="overflow-hidden">
          <ul className="ml-[20px] pl-3 border-l border-hairline dark:border-darkHairline space-y-0.5 py-1">
            {item.children?.map((child, idx) => {
              const childSection = child.search?.section;
              const isChildActive =
                isActiveRoute &&
                (childSection
                  ? currentSection === childSection || (!currentSection && idx === 0)
                  : !currentSection);
              return (
                <li key={`${child.to}-${child.label}`}>
                  <Link
                    to={child.to}
                    search={child.search}
                    onClick={onNavigate}
                    className={`block w-full text-left px-3 py-1.5 rounded-full text-[12.5px] transition-all ${
                      isChildActive
                        ? "bg-subtle dark:bg-darkSubtle text-inkPrimary dark:text-limeAccent font-bold"
                        : "font-medium text-inkSecondary dark:text-darkSecondary hover:bg-subtle dark:hover:bg-darkSubtle hover:text-inkPrimary dark:hover:text-white"
                    }`}
                  >
                    {child.label}
                  </Link>
                </li>
              );
            })}
            <li className="sr-only">{groupLabel}</li>
          </ul>
        </div>
      </div>
    </div>
  );
}

function ThemeQuickToggle() {
  const { resolved, setMode } = useTheme();
  const next = resolved === "dark" ? "light" : "dark";
  return (
    <button
      type="button"
      onClick={() => setMode(next)}
      data-tooltip={next === "dark" ? "Tema gelap" : "Tema terang"}
      aria-label={next === "dark" ? "Ganti ke tema gelap" : "Ganti ke tema terang"}
      className="sb-item w-full flex items-center gap-3 px-3 py-2 rounded-full text-[13px] font-medium text-inkSecondary dark:text-darkSecondary hover:bg-subtle dark:hover:bg-darkSubtle hover:text-inkPrimary dark:hover:text-white transition-all"
    >
      <span className="w-[17px] h-[17px] shrink-0 flex items-center justify-center">
        {resolved === "dark" ? <IconMoon size={16} /> : <IconSun size={16} />}
      </span>
      <span className="sb-text truncate">Ganti tema</span>
    </button>
  );
}

function SidebarUserCard() {
  const { user } = useAuth();
  const role: Role = user?.role ?? "staff";
  const email = user?.email ?? "";
  const name = email ? displayName(email) : "—";

  return (
    <Link
      to="/account/security"
      data-tooltip={name}
      className="sb-item w-full bg-subtle dark:bg-darkSubtle rounded-[16px] p-2.5 flex items-center gap-2.5 border border-hairline dark:border-darkHairline"
    >
      <div className="w-8 h-8 rounded-full bg-sageCard dark:bg-sageDark text-sageInk dark:text-sageInkDark font-bold text-[12px] flex items-center justify-center shrink-0">
        {initials(email)}
      </div>
      <div className="ws-expanded min-w-0 flex-1 text-left">
        <div className="text-[12px] font-bold truncate">{name}</div>
        <div className="text-[10.5px] text-inkSecondary dark:text-darkSecondary truncate">
          {ROLE_LABEL[role]} · {email || "—"}
        </div>
      </div>
    </Link>
  );
}
