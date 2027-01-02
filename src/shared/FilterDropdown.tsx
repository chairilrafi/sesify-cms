import { clsx } from "clsx";
import * as React from "react";
import { IconCheck, IconChevronDown } from "@/shared/icons";

export interface FilterDropdownOption {
  value: string;
  label: string;
  /** Opsional: titik warna status (pakai var CSS, bukan hex). */
  dotColor?: string;
}

/**
 * Dropdown filter kustom (non-native) dengan tema light/dark SESIFY,
 * ikon tipe, chevron berputar, dot warna opsional, dan navigasi keyboard.
 */
export function FilterDropdown({
  value,
  onChange,
  options,
  placeholder,
  icon,
  ariaLabel,
  className,
  fullWidth = false,
  hideEmptyOption = false,
}: {
  value: string;
  onChange: (value: string) => void;
  options: FilterDropdownOption[];
  placeholder: string;
  icon?: React.ReactNode;
  ariaLabel?: string;
  className?: string;
  /** Mode form/panel: lebar penuh dengan tinggi kontrol form (36px). */
  fullWidth?: boolean;
  /** Sembunyikan opsi kosong (placeholder) di menu — cocok untuk selector wajib. */
  hideEmptyOption?: boolean;
}) {
  const [open, setOpen] = React.useState(false);
  const [openUp, setOpenUp] = React.useState(false);
  const rootRef = React.useRef<HTMLDivElement>(null);
  const itemRefs = React.useRef<(HTMLButtonElement | null)[]>([]);

  const allItems = React.useMemo<FilterDropdownOption[]>(
    () => (hideEmptyOption ? options : [{ value: "", label: placeholder }, ...options]),
    [options, placeholder, hideEmptyOption],
  );

  React.useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        return;
      }
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const current = itemRefs.current.findIndex((el) => el === document.activeElement);
        const delta = e.key === "ArrowDown" ? 1 : -1;
        const next = (current + delta + allItems.length) % allItems.length;
        itemRefs.current[next]?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, allItems.length]);

  const selected = options.find((o) => o.value === value);
  const hasValue = Boolean(selected);
  const isFilterActive = !fullWidth && !hideEmptyOption && hasValue;

  return (
    <div ref={rootRef} className={clsx("relative", fullWidth && "w-full", className)}>
      <button
        type="button"
        aria-label={ariaLabel ?? placeholder}
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => {
          if (!open && rootRef.current) {
            const rect = rootRef.current.getBoundingClientRect();
            const spaceBelow = window.innerHeight - rect.bottom;
            const estHeight = Math.min(allItems.length * 36 + 16, 240);
            setOpenUp(spaceBelow < estHeight && rect.top > spaceBelow);
          }
          setOpen((v) => !v);
        }}
        className={clsx(
          "inline-flex items-center gap-1.5 border border-hairline dark:border-darkHairline transition-[background-color,border-color,color,box-shadow] ease-soft",
          "outline-none focus-visible:border-[var(--focus-accent)] focus-visible:ring-[3px] focus-visible:ring-accent/30",
          fullWidth
            ? "h-10 w-full justify-between rounded-[14px] bg-subtle dark:bg-darkSubtle px-3.5 text-[13px] text-inkPrimary dark:text-darkInk"
            : "h-9 rounded-full bg-subtle dark:bg-darkSubtle px-3.5 text-[12.5px] text-inkPrimary dark:text-darkInk",
          isFilterActive
            ? "bg-promoLight dark:bg-promoDark font-semibold text-inkPrimary dark:text-darkInk"
            : open
              ? "border-[var(--focus-accent)]"
              : "hover:border-inkMuted",
          fullWidth && open && "border-[var(--focus-accent)]",
        )}
      >
        <span className="flex min-w-0 items-center gap-2">
          {selected?.dotColor ? (
            <span
              className="h-1.5 w-1.5 shrink-0 rounded-full"
              style={{ backgroundColor: selected.dotColor }}
              aria-hidden="true"
            />
          ) : icon ? (
            <span
              className={clsx(
                "shrink-0",
                isFilterActive
                  ? "text-inkPrimary dark:text-darkInk"
                  : "text-inkSecondary dark:text-darkSecondary",
              )}
            >
              {icon}
            </span>
          ) : null}
          <span
            className={clsx(
              "truncate whitespace-nowrap",
              fullWidth && !selected && "text-inkMuted dark:text-darkSecondary",
            )}
          >
            {selected ? selected.label : placeholder}
          </span>
        </span>
        <IconChevronDown
          size={13}
          className={clsx(
            "shrink-0 transition-transform duration-[var(--dur-fast)] ease-soft",
            isFilterActive
              ? "text-inkPrimary dark:text-darkInk"
              : "text-inkSecondary dark:text-darkSecondary",
            open && "rotate-180",
          )}
        />
      </button>

      {open ? (
        <div
          role="listbox"
          aria-label={ariaLabel ?? placeholder}
          className={clsx(
            "animate-pop absolute left-0 z-50 max-h-60 space-y-0.5 overflow-y-auto rounded-[16px] border border-hairline dark:border-darkHairline bg-surface dark:bg-darkCard p-1.5 shadow-popover",
            openUp ? "bottom-[calc(100%+6px)]" : "top-[calc(100%+6px)]",
            fullWidth ? "w-full" : "min-w-[184px] max-w-[260px]",
          )}
        >
          {allItems.map((item, idx) => {
            const active = item.value === value;
            return (
              <button
                key={item.value || "__all__"}
                ref={(el) => {
                  itemRefs.current[idx] = el;
                }}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  onChange(item.value);
                  setOpen(false);
                }}
                className={clsx(
                  "flex w-full items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-left text-[12px] transition-colors ease-soft",
                  "outline-none focus-visible:bg-subtle dark:focus-visible:bg-darkSubtle",
                  active
                    ? "bg-subtle dark:bg-darkSubtle font-semibold text-inkPrimary dark:text-darkInk"
                    : "text-inkSecondary dark:text-darkSecondary hover:bg-subtle dark:hover:bg-darkSubtle hover:text-inkPrimary dark:hover:text-white",
                )}
              >
                {item.dotColor ? (
                  <span
                    className="h-1.5 w-1.5 shrink-0 rounded-full"
                    style={{ backgroundColor: item.dotColor }}
                    aria-hidden="true"
                  />
                ) : null}
                <span className="min-w-0 flex-1 truncate">{item.label}</span>
                {active ? (
                  <IconCheck size={13} className="shrink-0 text-[var(--focus-accent)]" />
                ) : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
