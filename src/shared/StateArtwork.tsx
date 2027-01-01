export type StateArtworkKind =
  | "empty"
  | "error"
  | "access"
  | "missing"
  | "offline"
  | "limit"
  | "expired"
  | "setup"
  | "success";

/** Ilustrasi state ringkas, memakai token CMS supaya mengikuti tema dan accent. */
export function StateArtwork({
  kind,
  compact = false,
}: {
  kind: StateArtworkKind;
  compact?: boolean;
}) {
  const symbols: Record<StateArtworkKind, string> = {
    empty: "○",
    error: "!",
    access: "×",
    missing: "404",
    offline: "",
    limit: "429",
    expired: "",
    setup: "",
    success: "",
  };
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 220 130"
      className={`h-auto max-w-full ${compact ? "w-24" : "w-44"}`}
    >
      <ellipse cx="110" cy="112" rx="76" ry="8" fill="var(--accent-soft)" />
      <rect
        x="31"
        y="18"
        width="148"
        height="90"
        rx="15"
        fill="var(--elevated)"
        stroke="var(--hairline-c)"
        strokeWidth="2"
      />
      <path d="M32 42h146" stroke="var(--hairline-c)" strokeWidth="2" />
      <circle cx="45" cy="30" r="3" fill="var(--accent)" />
      <circle cx="56" cy="30" r="3" fill="var(--hairline-c)" />
      <circle cx="67" cy="30" r="3" fill="var(--hairline-c)" />
      <rect x="46" y="55" width="52" height="7" rx="3.5" fill="var(--control-bg)" />
      <rect x="46" y="69" width="68" height="7" rx="3.5" fill="var(--control-bg)" />
      <rect x="46" y="83" width="40" height="7" rx="3.5" fill="var(--control-bg)" />
      <circle
        cx="151"
        cy="81"
        r="26"
        fill="var(--accent)"
        stroke="var(--elevated)"
        strokeWidth="4"
      />
      {kind === "offline" ? (
        <g fill="none" stroke="var(--on-accent)" strokeWidth="2.5" strokeLinecap="round">
          <path d="M139 77a18 18 0 0 1 24 0M143 82a12 12 0 0 1 16 0M148 87a5 5 0 0 1 6 0M140 70l22 22" />
        </g>
      ) : kind === "expired" ? (
        <g fill="none" stroke="var(--on-accent)" strokeWidth="2.5" strokeLinecap="round">
          <circle cx="151" cy="81" r="12" />
          <path d="M151 74v8l6 4" />
        </g>
      ) : kind === "setup" ? (
        <g fill="none" stroke="var(--on-accent)" strokeWidth="2.5" strokeLinecap="round">
          <circle
            cx="151"
            cy="81"
            r="12"
            strokeDasharray="20 12"
            className="animate-spin"
            style={{ transformOrigin: "151px 81px" }}
          />
          <circle cx="151" cy="81" r="3" fill="var(--on-accent)" stroke="none" />
        </g>
      ) : kind === "success" ? (
        <g
          fill="none"
          stroke="var(--on-accent)"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M140 81.5l7.5 7.5 15-16" className="animate-ring" />
        </g>
      ) : (
        <text
          x="151"
          y="87"
          textAnchor="middle"
          fontSize={symbols[kind].length > 1 ? 13 : 25}
          fontWeight="700"
          fill="var(--on-accent)"
        >
          {symbols[kind]}
        </text>
      )}
    </svg>
  );
}
