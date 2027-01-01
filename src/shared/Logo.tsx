const PATH_TOP =
  "M 78 19 H 43 C 27 19 19 28 19 40 C 19 52 28 58 41 58 L 49 44 H 44 C 37 44 34 42 34 38.5 C 34 35 37 33 44 33 H 78 C 80.2 33 82 31.2 82 29 V 23 C 82 20.8 80.2 19 78 19 Z";
const PATH_BOTTOM =
  "M 22 81 H 57 C 73 81 81 72 81 60 C 81 48 72 42 59 42 L 51 56 H 56 C 63 56 66 58 66 61.5 C 66 65 63 67 56 67 H 22 C 19.8 67 18 68.8 18 71 V 77 C 18 79.2 19.8 81 22 81 Z";

/**
 * Mark SESIFY final — Refined Dual-Arc S Monogram (Brand Kit Opsi 1).
 */
export function LogoMark({ size = 18, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      className={className}
      aria-hidden="true"
      role="img"
    >
      <path d={PATH_TOP} fill="currentColor" />
      <path d={PATH_BOTTOM} fill="currentColor" />
    </svg>
  );
}

/**
 * App icon squircle SESIFY (default preset deep-navy: #09111F / limeAccent).
 */
export function LogoBadge({ size = 36 }: { size?: number }) {
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-[22%] bg-[#09111F] text-limeAccent shadow-[inset_0_0_0_1px_rgba(255,255,255,0.12)]"
      style={{ width: size, height: size }}
    >
      <LogoMark size={Math.round(size * 0.68)} />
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
      <LogoBadge size={size} />
      {showText ? (
        <span className="font-display text-[16px] font-extrabold tracking-[-0.03em]">SESIFY</span>
      ) : null}
    </span>
  );
}
