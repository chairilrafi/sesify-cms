import * as React from "react";

export type ThemeMode = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";
export type AccentTheme = "lime" | "mint" | "sky" | "lavender" | "peach" | "rose";

const STORAGE_KEY = "sesify.theme";
const ACCENT_KEY = "sesify.accent";

interface ThemeContextValue {
  mode: ThemeMode;
  resolved: ResolvedTheme;
  setMode: (mode: ThemeMode) => void;
  accent: AccentTheme;
  setAccent: (accent: AccentTheme) => void;
}

/** Daftar accent kova-admin (sumber untuk switcher Topbar). */
export const ACCENT_THEMES: { id: AccentTheme; label: string; swatch: string }[] = [
  { id: "lime", label: "Lime", swatch: "#E4E64A" },
  { id: "mint", label: "Mint", swatch: "#5EEAD4" },
  { id: "sky", label: "Sky", swatch: "#7DD3FC" },
  { id: "lavender", label: "Lavender", swatch: "#C4B5FD" },
  { id: "peach", label: "Coral", swatch: "#FDBA74" },
  { id: "rose", label: "Rose", swatch: "#FDA4AF" },
];

export const ACCENTS: AccentTheme[] = ACCENT_THEMES.map((a) => a.id);

const ThemeContext = React.createContext<ThemeContextValue | null>(null);

function readStoredMode(): ThemeMode {
  if (typeof localStorage === "undefined") return "system";
  const raw = localStorage.getItem(STORAGE_KEY);
  return raw === "light" || raw === "dark" || raw === "system" ? raw : "system";
}

function readStoredAccent(): AccentTheme {
  if (typeof localStorage === "undefined") return "lime";
  const raw = localStorage.getItem(ACCENT_KEY);
  return ACCENTS.includes(raw as AccentTheme) ? (raw as AccentTheme) : "lime";
}

function systemTheme(): ResolvedTheme {
  if (typeof window === "undefined" || !window.matchMedia) return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function resolve(mode: ThemeMode): ResolvedTheme {
  return mode === "system" ? systemTheme() : mode;
}

let transitionTimer: ReturnType<typeof setTimeout> | undefined;

function apply(resolved: ResolvedTheme, animate = false): void {
  const root = document.documentElement;
  if (
    animate &&
    root.dataset.theme !== resolved &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    clearTimeout(transitionTimer);
    root.classList.add("theme-transitioning");
    transitionTimer = setTimeout(() => root.classList.remove("theme-transitioning"), 250);
  }
  root.classList.toggle("dark", resolved === "dark");
  root.setAttribute("data-theme", resolved);
  root.style.colorScheme = resolved;
}

function applyAccent(accent: AccentTheme): void {
  const root = document.documentElement;
  if (accent === "lime") delete root.dataset.accent;
  else root.dataset.accent = accent;
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = React.useState<ThemeMode>(readStoredMode);
  const [resolved, setResolved] = React.useState<ResolvedTheme>(() => resolve(readStoredMode()));
  const [accent, setAccentState] = React.useState<AccentTheme>(readStoredAccent);
  const initialized = React.useRef(false);

  React.useEffect(() => {
    const next = resolve(mode);
    setResolved(next);
    apply(next, initialized.current);
    initialized.current = true;
    if (mode === "system") localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, mode);
  }, [mode]);

  React.useEffect(() => {
    applyAccent(accent);
    if (accent === "lime") localStorage.removeItem(ACCENT_KEY);
    else localStorage.setItem(ACCENT_KEY, accent);
  }, [accent]);

  React.useEffect(() => {
    if (mode !== "system" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      const next = mq.matches ? "dark" : "light";
      setResolved(next);
      apply(next, true);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [mode]);

  const setMode = React.useCallback((next: ThemeMode) => setModeState(next), []);
  const setAccent = React.useCallback((next: AccentTheme) => setAccentState(next), []);

  const value = React.useMemo(
    () => ({ mode, resolved, setMode, accent, setAccent }),
    [mode, resolved, setMode, accent, setAccent],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = React.useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider");
  return ctx;
}
