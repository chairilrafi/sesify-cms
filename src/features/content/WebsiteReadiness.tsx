import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { clsx } from "clsx";
import { fetchContentTheme } from "@/features/content/service";
import { usePersistentFlag } from "@/lib/ui-state";
import { IconCheck, IconChevronRight, IconClose } from "@/shared/icons";

export const GUIDE_DISMISSED_KEY = "sesify.website.guide.dismissed";

export interface ReadinessInput {
  hasLogo: boolean;
  hasHero: boolean;
  galeriCount: number;
  faqCount: number;
}

export interface ReadinessStep {
  key: "tema" | "galeri" | "faq";
  label: string;
  detail: string;
  done: boolean;
}

export function buildReadinessSteps(input: ReadinessInput): ReadinessStep[] {
  return [
    {
      key: "tema",
      label: "Logo",
      detail: input.hasLogo ? "Terpasang" : "Unggah logo brand",
      done: input.hasLogo,
    },
    {
      key: "tema",
      label: "Judul hero",
      detail: input.hasHero ? "Sudah diisi" : "Tulis judul utama",
      done: input.hasHero,
    },
    {
      key: "galeri",
      label: "Galeri",
      detail: input.galeriCount >= 3 ? `${input.galeriCount} foto` : `${input.galeriCount}/3 foto`,
      done: input.galeriCount >= 3,
    },
    {
      key: "faq",
      label: "FAQ",
      detail:
        input.faqCount >= 2 ? `${input.faqCount} tanya-jawab` : `${input.faqCount}/2 tanya-jawab`,
      done: input.faqCount >= 2,
    },
  ];
}

/**
 * Shared readiness state dari cache React Query `["content-theme", ""]`.
 * Nol extra request saat owner berpindah halaman; otomatis nonaktif untuk role lain.
 */
export function useWebsiteReadiness(enabled: boolean) {
  const q = useQuery({
    queryKey: ["content-theme", ""],
    queryFn: () => fetchContentTheme(""),
    enabled,
    staleTime: 60_000,
  });

  if (!enabled || !q.data) {
    return { ready: false, doneCount: 0, total: 4, remaining: 0, steps: [] as ReadinessStep[] };
  }

  const { theme, form } = q.data;
  const steps = buildReadinessSteps({
    hasLogo: Boolean(theme.logo_url?.trim()),
    hasHero: Boolean(form.hero.title.trim()),
    galeriCount: form.galeri.length,
    faqCount: form.faq.filter((f) => f.q.trim() && f.a.trim()).length,
  });
  const doneCount = steps.filter((s) => s.done).length;
  return {
    ready: true,
    doneCount,
    total: steps.length,
    remaining: steps.length - doneCount,
    steps,
  };
}

export function WebsiteReadinessCard({
  override,
  activeSection,
}: {
  /** Opsional: pakai state lokal live saat berada di halaman Website Booking. */
  override?: ReadinessInput;
  activeSection?: string;
}) {
  const navigate = useNavigate();
  const [dismissed, setDismissed] = usePersistentFlag(GUIDE_DISMISSED_KEY, false);
  const queried = useWebsiteReadiness(!override);

  if (dismissed) return null;

  const steps = override ? buildReadinessSteps(override) : queried.steps;
  if (steps.length === 0) return null;

  const doneCount = steps.filter((s) => s.done).length;
  if (doneCount === steps.length) return null;
  const pct = Math.round((doneCount / steps.length) * 100);

  return (
    <section
      aria-label="Checklist siap tayang"
      className="rounded-[24px] border border-hairline dark:border-darkHairline bg-surface dark:bg-darkCard p-4 shadow-[var(--shadow-card)]"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-[14px] font-semibold tracking-[-0.015em] text-inkPrimary dark:text-darkInk">
              Lengkapi halaman booking
            </h2>
            <span className="inline-flex items-center rounded-full bg-[var(--status-info-bg)] px-2.5 py-0.5 font-tabular text-[12px] font-semibold text-tealAccent">
              {doneCount}/{steps.length} siap
            </span>
          </div>
          <p className="mt-0.5 text-[12.5px] text-inkSecondary dark:text-darkSecondary">
            Selesaikan langkah berikut agar halaman booking terlihat meyakinkan saat dibagikan.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Tutup panduan"
          title="Tutup panduan"
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] text-inkSecondary dark:text-darkSecondary transition-colors hover:bg-subtle dark:hover:bg-darkSubtle hover:text-inkPrimary dark:hover:text-darkInk"
        >
          <IconClose size={14} />
        </button>
      </div>

      <div
        className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-subtle dark:bg-darkSubtle"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className="h-full rounded-full bg-tealAccent transition-[width] duration-[var(--dur-slow)] ease-soft"
          style={{ width: `${pct}%` }}
        />
      </div>

      <div className="mt-3.5 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {steps.map((step, idx) => {
          const isHere = activeSection === step.key && !step.done;
          return (
            <button
              key={step.label}
              type="button"
              onClick={() => void navigate({ to: "/content", search: { section: step.key } })}
              className={clsx(
                "group flex items-center gap-3 rounded-[12px] border px-3 py-2.5 text-left transition-[border-color,background-color,box-shadow] duration-[var(--dur-fast)] ease-soft",
                step.done
                  ? "border-hairline dark:border-darkHairline bg-canvas/50 dark:bg-darkCanvas/50 hover:border-hairline dark:hover:border-darkHairline"
                  : isHere
                    ? "border-tealAccent/50 bg-[var(--status-info-bg)]/45 shadow-[0_1px_2px_rgb(10_21_51/0.05)]"
                    : "border-hairline dark:border-darkHairline bg-subtle dark:bg-darkSubtle hover:border-tealAccent/45 hover:bg-surface dark:hover:bg-darkCard",
              )}
            >
              <span
                className={clsx(
                  "flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-tabular text-[12px] font-semibold",
                  step.done
                    ? "bg-[var(--status-ok-bg)] text-[var(--status-ok-fg)]"
                    : isHere
                      ? "bg-inkPrimary dark:bg-limeAccent text-white dark:text-inkPrimary"
                      : "bg-subtle dark:bg-darkSubtle text-inkSecondary dark:text-darkSecondary group-hover:bg-[var(--status-info-bg)] group-hover:text-tealAccent",
                )}
              >
                {step.done ? <IconCheck size={13} /> : idx + 1}
              </span>

              <div className="min-w-0 flex-1">
                <p
                  className={clsx(
                    "truncate text-[13px] font-semibold",
                    step.done
                      ? "text-inkSecondary dark:text-darkSecondary"
                      : "text-inkPrimary dark:text-darkInk",
                  )}
                >
                  {step.label}
                </p>
                <p
                  className={clsx(
                    "truncate font-tabular text-[12px]",
                    step.done
                      ? "text-[var(--status-ok-fg)]"
                      : "text-inkSecondary dark:text-darkSecondary",
                  )}
                >
                  {step.detail}
                </p>
              </div>

              {!step.done ? (
                <IconChevronRight
                  size={14}
                  className="shrink-0 text-inkSecondary dark:text-darkSecondary transition-transform duration-[var(--dur-fast)] ease-soft group-hover:translate-x-0.5 group-hover:text-tealAccent"
                />
              ) : null}
            </button>
          );
        })}
      </div>
    </section>
  );
}
