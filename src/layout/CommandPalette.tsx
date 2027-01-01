import { useNavigate } from "@tanstack/react-router";
import * as React from "react";
import { NAV, type NavItem } from "@/layout/nav";
import type { Role } from "@/lib/auth";

interface CmdItem {
  label: string;
  group: string;
  to: string;
  search?: Record<string, string>;
}

/** Port CommandPalette kova-admin: flatten NAV role aktif → navigasi. */
export function CommandPalette({
  open,
  onClose,
  role,
}: {
  open: boolean;
  onClose: () => void;
  role: Role;
}) {
  const navigate = useNavigate();
  const [query, setQuery] = React.useState("");
  const inputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (!open) return;
    setQuery("");
    const id = window.setTimeout(() => inputRef.current?.focus(), 0);
    return () => window.clearTimeout(id);
  }, [open]);

  React.useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const items = React.useMemo<CmdItem[]>(() => {
    const out: CmdItem[] = [];
    const add = (groupLabel: string, it: NavItem) => {
      if (it.children?.length) {
        for (const child of it.children) {
          out.push({
            label: child.label,
            group: groupLabel,
            to: child.to,
            search: child.search,
          });
        }
        return;
      }
      out.push({ label: it.label, group: groupLabel, to: it.to, search: it.search });
    };
    for (const group of NAV[role] ?? []) {
      const groupLabel = group.label ?? "Workspace";
      for (const it of group.items) add(groupLabel, it);
    }
    return out;
  }, [role]);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) => i.label.toLowerCase().includes(q) || i.group.toLowerCase().includes(q),
    );
  }, [items, query]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-[12vh]">
      <div
        onClick={onClose}
        aria-hidden="true"
        className="absolute inset-0 bg-black/50 backdrop-blur-xs"
      />
      <div className="animate-pop relative bg-surface dark:bg-darkCard border border-hairline dark:border-darkHairline rounded-[22px] max-w-[540px] w-full shadow-drawer overflow-hidden">
        <div className="border-b border-hairline p-4 dark:border-darkHairline">
          <div className="flex min-h-12 items-center gap-3 rounded-[14px] border border-hairline bg-subtle px-3.5 focus-within:border-[var(--focus-accent)] focus-within:ring-[3px] focus-within:ring-accent/30 dark:border-darkHairline dark:bg-darkSubtle">
            <svg
              aria-hidden="true"
              className="w-4 h-4 text-inkSecondary dark:text-darkSecondary shrink-0"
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
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari halaman atau menu..."
              aria-label="Cari halaman atau menu"
              className="min-h-12 min-w-0 flex-1 border-0 bg-transparent text-[13.5px] text-inkPrimary outline-none placeholder:text-inkMuted dark:text-darkInk dark:placeholder:text-darkSecondary"
            />
            <kbd className="text-[10px] font-bold text-inkSecondary dark:text-darkSecondary bg-subtle dark:bg-darkSubtle px-2 py-0.5 rounded-md">
              ESC
            </kbd>
          </div>
        </div>
        <div className="max-h-[320px] overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 ? (
            <p className="px-3.5 py-6 text-center text-[12.5px] text-inkSecondary dark:text-darkSecondary">
              Tidak ada halaman yang cocok.
            </p>
          ) : (
            filtered.map((item) => (
              <button
                key={`${item.group}-${item.to}-${item.label}`}
                type="button"
                onClick={() => {
                  void navigate({ to: item.to, search: item.search });
                  onClose();
                }}
                className="w-full flex justify-between items-center px-3.5 py-2.5 rounded-[12px] text-[13px] hover:bg-subtle dark:hover:bg-darkSubtle"
              >
                <span className="font-medium text-inkPrimary dark:text-darkInk">{item.label}</span>
                <span className="text-[11px] text-inkSecondary dark:text-darkSecondary">
                  {item.group}
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
