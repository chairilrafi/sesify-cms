import * as React from "react";
import { createPortal } from "react-dom";

type ToastTone = "ok" | "danger" | "info" | "warn";
type ToastItem = { id: number; title: string; description?: string; tone: ToastTone };

interface ToastContextValue {
  toast: (input: { title: string; description?: string; tone?: ToastTone }) => void;
}

const ToastContext = React.createContext<ToastContextValue | null>(null);

const TOAST_DOT: Record<ToastTone, string> = {
  ok: "bg-tealAccent",
  danger: "bg-danger",
  warn: "bg-limeAccent",
  info: "bg-periwinkle",
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = React.useState<ToastItem[]>([]);
  const counter = React.useRef(0);

  const remove = React.useCallback((id: number) => {
    setItems((list) => list.filter((t) => t.id !== id));
  }, []);

  const toast = React.useCallback<ToastContextValue["toast"]>(
    ({ title, description, tone = "ok" }) => {
      counter.current += 1;
      const id = counter.current;
      setItems((list) => [...list, { id, title, description, tone }]);
      setTimeout(() => remove(id), 4200);
    },
    [remove],
  );

  const value = React.useMemo(() => ({ toast }), [toast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      {createPortal(
        <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 pointer-events-none max-w-[350px] w-full">
          {items.map((t) => (
            <div
              key={t.id}
              role="status"
              className="toast-enter pointer-events-auto bg-surface dark:bg-darkCard border border-hairline dark:border-darkHairline text-inkPrimary dark:text-darkInk text-[12.5px] font-medium px-4 py-3 rounded-[16px] shadow-popover flex items-center gap-2.5"
            >
              <span
                className={`w-2.5 h-2.5 rounded-full ${TOAST_DOT[t.tone] ?? TOAST_DOT.ok} shrink-0`}
              />
              <div className="flex-1 min-w-0">
                <p>{t.title}</p>
                {t.description ? (
                  <p className="mt-0.5 text-[11.5px] font-normal text-inkSecondary dark:text-darkSecondary">
                    {t.description}
                  </p>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => remove(t.id)}
                aria-label="Tutup notifikasi"
                className="text-inkMuted hover:text-inkPrimary dark:hover:text-white text-[12px] shrink-0"
              >
                ✕
              </button>
            </div>
          ))}
        </div>,
        document.body,
      )}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = React.useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within ToastProvider");
  return ctx;
}
