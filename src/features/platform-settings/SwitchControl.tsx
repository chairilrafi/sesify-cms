import { clsx } from "clsx";

export function SwitchControl({
  checked,
  onToggle,
  ariaLabel,
  disabled = false,
}: {
  checked: boolean;
  onToggle: () => void;
  ariaLabel: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={onToggle}
      className={clsx(
        "relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors ease-soft",
        "outline-none focus-visible:ring-[3px] focus-visible:ring-accent/35 disabled:cursor-not-allowed disabled:opacity-50",
        checked
          ? "border-accent bg-accent"
          : "border-hairline bg-subtle dark:border-darkHairline dark:bg-darkSubtle",
      )}
    >
      <span
        aria-hidden="true"
        className={clsx(
          "inline-block h-4 w-4 rounded-full shadow-sm transition-transform duration-150 ease-soft",
          checked
            ? "translate-x-[22px] bg-on-accent"
            : "translate-x-[3px] bg-inkMuted/80 dark:bg-darkSecondary",
        )}
      />
    </button>
  );
}
