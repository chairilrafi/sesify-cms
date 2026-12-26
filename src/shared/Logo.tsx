/**
 * Brand mark SESIFY — mengikuti gaya mark kova-admin (satu path currentColor)
 * agar bisa diletakkan di dalam lingkaran `bg-inkPrimary dark:bg-limeAccent`
 * tanpa warna hardcode.
 */
export function LogoMark({ size = 16, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
      role="img"
    >
      <path d="M12 3.5L21 19.5H3L12 3.5ZM12 9.4L7.8 16.8H16.2L12 9.4Z" />
    </svg>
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
