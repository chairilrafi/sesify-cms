import { clsx } from "clsx";
import * as React from "react";
import { createPortal } from "react-dom";
import { twMerge } from "tailwind-merge";
import { Button } from "@/shared/Button";
import { IconClose } from "@/shared/icons";

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])';

export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = "sm",
}: {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  description?: React.ReactNode;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  size?: "sm" | "md" | "lg" | "xl";
}) {
  const panelRef = React.useRef<HTMLDivElement>(null);
  const onCloseRef = React.useRef(onClose);
  onCloseRef.current = onClose;
  const titleId = React.useId();
  const descId = React.useId();

  // onClose sering berupa arrow inline dari pemanggil; menyimpannya di ref
  // mencegah effect di bawah dijalankan ulang tiap render (tiap ketik di input),
  // yang dulu melempar fokus ke tombol Tutup dan membuat input tak bisa diketik.
  React.useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    const bodyFirst = panel?.querySelector<HTMLElement>(`[data-dialog-body] ${FOCUSABLE}`);
    const focusables = panel ? Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)) : [];
    (bodyFirst ?? focusables[0] ?? panel)?.focus();

    function onKeyDown(e: KeyboardEvent) {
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
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = prevOverflow;
      previouslyFocused?.focus?.();
    };
  }, [open]);

  if (!open) return null;

  const maxW =
    size === "sm"
      ? "max-w-[380px]"
      : size === "md"
        ? "max-w-[450px]"
        : size === "lg"
          ? "max-w-[600px]"
          : "max-w-[760px]";

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        onClick={onClose}
        aria-hidden="true"
        className="animate-fade absolute inset-0 bg-black/50 backdrop-blur-xs"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        tabIndex={-1}
        className={twMerge(
          clsx(
            "animate-pop relative flex max-h-[calc(100dvh-2rem)] w-full flex-col overflow-hidden",
            "bg-surface dark:bg-darkCard border border-hairline dark:border-darkHairline rounded-[24px] p-6 shadow-drawer space-y-4",
            maxW,
          ),
        )}
      >
        <div className="flex items-start justify-between gap-3 shrink-0">
          <div>
            <h2 id={titleId} className="text-[17px] font-bold">
              {title}
            </h2>
            {description ? (
              <p id={descId} className="mt-1 text-[13px] text-inkSecondary dark:text-darkSecondary">
                {description}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="w-8 h-8 rounded-full bg-subtle dark:bg-darkSubtle hover:bg-hairline dark:hover:bg-darkHairline flex items-center justify-center text-inkSecondary dark:text-darkSecondary shrink-0"
          >
            <IconClose size={14} />
          </button>
        </div>
        {children ? (
          <div data-dialog-body className="min-h-0 flex-1 overflow-y-auto">
            {children}
          </div>
        ) : null}
        {footer ? <div className="flex justify-end gap-2.5 pt-2 shrink-0">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  );
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Konfirmasi",
  cancelLabel = "Batal",
  destructive = false,
  busy = false,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            {cancelLabel}
          </Button>
          <Button variant={destructive ? "danger" : "primary"} onClick={onConfirm} disabled={busy}>
            {busy ? "Memproses…" : confirmLabel}
          </Button>
        </>
      }
    />
  );
}
