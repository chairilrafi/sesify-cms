import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import { Input } from "@/shared/Input";
import { IconClose, IconSearch } from "@/shared/icons";

/** Input cari dengan ikon dan tombol bersihkan. SSOT untuk toolbar list. */
export function SearchInput({
  value,
  onChange,
  placeholder = "Cari…",
  ariaLabel,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
}) {
  return (
    <div className={twMerge(clsx("relative", className))}>
      <IconSearch
        size={14}
        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-inkSecondary dark:text-darkSecondary"
      />
      <Input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel ?? placeholder}
        className="h-9 rounded-full border-hairline dark:border-darkHairline bg-subtle dark:bg-darkSubtle py-0 pl-9 pr-8 text-[12.5px]"
      />
      {value ? (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Bersihkan pencarian"
          className="absolute right-2 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full text-inkSecondary transition-colors ease-soft hover:bg-hairline dark:hover:bg-darkHairline hover:text-inkPrimary dark:hover:text-white"
        >
          <IconClose size={12} />
        </button>
      ) : null}
    </div>
  );
}
