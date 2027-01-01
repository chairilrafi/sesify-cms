import { clsx } from "clsx";
import * as React from "react";
import { createPortal } from "react-dom";
import { twMerge } from "tailwind-merge";
import { IconClose } from "@/shared/icons";

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])';

/**
 * Panel samping floating kova: inset di bawah topbar (`.sidepanel-shell`),
 * sudut rounded 24px, backdrop tipis (`.sidepanel-scrim`). Selalu ter-mount
 * seperti kova agar slide-in/out memakai transisi CSS (bukan remount).
 */
export function SidePanel({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  width,
}: {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  description?: React.ReactNode;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  width?: string;
}) {
  const panelRef = React.useRef<HTMLDivElement>(null);
  const onCloseRef = React.useRef(onClose);
  onCloseRef.current = onClose;
  const titleId = React.useId();
  const descId = React.useId();

  // Konten tetap ter-render selama animasi slide-out (0.36s) agar panel tidak
  // kosong saat menutup; setelah itu di-unmount supaya tidak ada beban/query
  // tersembunyi ketika panel tertutup.
  const [keepContent, setKeepContent] = React.useState(open);
  React.useEffect(() => {
    if (open) {
      setKeepContent(true);
      return;
    }
    const id = window.setTimeout(() => setKeepContent(false), 380);
    return () => window.clearTimeout(id);
  }, [open]);

  React.useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    const body = panel?.querySelector<HTMLElement>("[data-sidepanel-body]");
    const bodyFirst = body?.querySelector<HTMLElement>(FOCUSABLE);
    const focusables = panel ? Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)) : [];
    (bodyFirst ?? focusables[0] ?? panel)?.focus();

    function onKeyDown(e: KeyboardEvent) {
      const activeDialog = document.activeElement?.closest('[role="dialog"][aria-modal="true"]');
      if (activeDialog && activeDialog !== panel) return;
      if (e.key === "Escape") {
        e.preventDefault();
        onCloseRef.current();
        return;
      }
      if (e.key !== "Tab" || !panel) return;
      const list = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (list.length === 0) return;
      const first = list[0];
      const last = list[list.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      previouslyFocused?.focus?.();
    };
  }, [open]);

  const widthClass = width
    ? width
        .split(/\s+/)
        .map((t) => `${t}!`)
        .join(" ")
    : "";

  return createPortal(
    <>
      <div
        onClick={() => onCloseRef.current()}
        className={clsx("sidepanel-scrim", open && "open")}
        aria-hidden="true"
      />
      <aside
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        aria-hidden={!open}
        inert={!open}
        tabIndex={-1}
        className={twMerge(
          clsx(
            "sidepanel-shell",
            open && "open",
            "bg-surface/95 dark:bg-darkCard/95 backdrop-blur-md border border-hairline dark:border-darkHairline rounded-[24px] shadow-drawer flex flex-col overflow-hidden",
            widthClass,
          ),
        )}
      >
        <div className="px-6 py-4 border-b border-hairline dark:border-darkHairline flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 id={titleId} className="text-[15.5px] font-bold truncate">
              {title}
            </h2>
            {description ? (
              <p
                id={descId}
                className="text-[11.5px] text-inkSecondary dark:text-darkSecondary truncate"
              >
                {description}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => onCloseRef.current()}
            aria-label="Tutup"
            className="w-8 h-8 rounded-full bg-subtle dark:bg-darkSubtle hover:bg-hairline dark:hover:bg-darkHairline flex items-center justify-center text-inkSecondary dark:text-darkSecondary shrink-0"
          >
            <IconClose size={14} />
          </button>
        </div>

        <div data-sidepanel-body className="flex-1 overflow-y-auto p-6 space-y-5">
          {keepContent ? children : null}
        </div>

        {keepContent && footer ? (
          <div className="px-6 py-4 border-t border-hairline dark:border-darkHairline flex justify-end gap-2.5 shrink-0">
            {footer}
          </div>
        ) : null}
      </aside>
    </>,
    document.body,
  );
}
