/**
 * Mark SESIFY sama dengan web; warna mengikuti konteks light/dark CMS.
 */
export function LogoMark({ size = 16, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      role="img"
    >
      <path d="M26 9.5H13.5a3.75 3.75 0 0 0 0 7.5H23" />
      <path d="M10 26.5H22.5a3.75 3.75 0 0 0 0-7.5H13" />
    </svg>
  );
}

export function LogoBadge() {
  return (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-inkPrimary text-white transition-colors dark:bg-limeAccent dark:text-inkPrimary">
      <LogoMark size={16} />
    </span>
  );
}

export function Logo({
  size = 28,
  className,
  showText = true,
}: {
  size?: number;
  className?: string;
  showText?: boolean;
}) {
  return (
    <span className={className ?? "inline-flex items-center gap-2.5"}>
      <LogoMark size={size} />
      {showText ? (
        <span className="font-display text-[16px] font-bold tracking-[-0.02em]">SESIFY</span>
      ) : null}
    </span>
  );
}
