import { clsx } from "clsx";
import type { InputHTMLAttributes, TextareaHTMLAttributes } from "react";
import * as React from "react";
import { twMerge } from "tailwind-merge";
import { FilterDropdown } from "@/shared/FilterDropdown";

export function Input({
  className,
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & { ref?: React.Ref<HTMLInputElement> }) {
  return (
    <input
      className={twMerge(
        clsx(
          "w-full rounded-[14px] border border-hairline dark:border-darkHairline bg-subtle dark:bg-darkSubtle px-3.5 py-2.5 text-[13px] text-inkPrimary dark:text-darkInk outline-none transition-[border-color,box-shadow] ease-soft",
          "placeholder:text-inkMuted dark:placeholder:text-darkSecondary",
          "focus:border-[var(--focus-accent)] focus:ring-[3px] focus:ring-accent/30",
          className,
        ),
      )}
      {...rest}
    />
  );
}

export function Textarea({ className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={twMerge(
        clsx(
          "w-full min-h-[56px] rounded-[14px] border border-hairline dark:border-darkHairline bg-subtle dark:bg-darkSubtle px-3.5 py-2.5 text-[13px] text-inkPrimary dark:text-darkInk outline-none transition-[border-color,box-shadow] ease-soft resize-y",
          "placeholder:text-inkMuted dark:placeholder:text-darkSecondary",
          "focus:border-[var(--focus-accent)] focus:ring-[3px] focus:ring-accent/30",
          className,
        ),
      )}
      {...rest}
    />
  );
}

interface SelectOption {
  value: string;
  label: string;
}

export function Select({
  className,
  options,
  value,
  onChange,
  placeholder,
  ariaLabel,
}: {
  className?: string;
  options: SelectOption[];
  value?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
}) {
  return (
    <FilterDropdown
      className={className}
      options={options}
      value={value ?? ""}
      onChange={(next) => onChange?.(next)}
      placeholder={placeholder ?? "Pilih…"}
      ariaLabel={ariaLabel}
      fullWidth
      hideEmptyOption={!placeholder}
    />
  );
}

interface FieldProps {
  label: string;
  hint?: string;
  tooltip?: string;
  error?: string;
  required?: boolean;
  /** Id kontrol di dalam field; dipakai label + tautan "lengkapi isian". */
  htmlFor?: string;
  children: React.ReactNode;
}

export function Field({ label, hint, tooltip, error, required, htmlFor, children }: FieldProps) {
  const id = htmlFor ?? label.replace(/\s+/g, "-").toLowerCase();
  return (
    <label htmlFor={id} className="block">
      <span className="mb-1.5 flex items-center gap-1.5 text-[12px] font-semibold text-inkPrimary dark:text-darkInk">
        <span>
          {label}
          {required ? <span className="ml-1 text-danger">*</span> : null}
        </span>
        {tooltip ? <FieldTooltip text={tooltip} label={label} /> : null}
      </span>
      {children}
      {hint ? (
        <span className="mt-1 block text-[12px] font-normal text-inkSecondary dark:text-darkSecondary">
          {hint}
        </span>
      ) : null}
      {error ? <p className="mt-1 text-xs text-danger">{error}</p> : null}
    </label>
  );
}

function FieldTooltip({ text, label }: { text: string; label: string }) {
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLSpanElement>(null);

  React.useEffect(() => {
    if (!open) return;
    function onDown(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <span ref={ref} className="group relative inline-flex shrink-0 items-center">
      <button
        type="button"
        aria-label={`Penjelasan ${label}`}
        aria-expanded={open}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        className="flex h-4 w-4 items-center justify-center rounded-full border border-hairline dark:border-darkHairline bg-subtle dark:bg-darkSubtle font-sans text-[10px] font-semibold leading-none text-inkSecondary dark:text-darkSecondary transition-colors hover:text-inkPrimary dark:hover:text-darkInk focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
      >
        ?
      </button>
      {open ? (
        <span
          role="tooltip"
          className="absolute bottom-full left-1/2 z-40 mb-1.5 w-60 -translate-x-1/2 rounded-[12px] border border-hairline dark:border-darkHairline bg-surface dark:bg-darkCard px-3 py-2 text-[12px] font-normal leading-relaxed text-inkPrimary dark:text-darkInk shadow-popover"
        >
          {text}
        </span>
      ) : null}
    </span>
  );
}
