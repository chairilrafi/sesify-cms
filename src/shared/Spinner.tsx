import { twMerge } from "tailwind-merge";

export function Spinner({ className = "" }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={twMerge(
        "inline-block h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-current/25 border-t-current motion-reduce:animate-none",
        className,
      )}
    />
  );
}
