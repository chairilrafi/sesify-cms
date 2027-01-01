import type { ReactNode } from "react";
import { Button } from "@/shared/Button";

export type BillingResultKind =
  | "verifying"
  | "pending"
  | "paid"
  | "scheduled"
  | "failed"
  | "uncertain";

export interface BillingResultRow {
  label: string;
  value: ReactNode;
  mono?: boolean;
}

export interface BillingResultAction {
  label: string;
  onClick: () => void;
  loading?: boolean;
  loadingLabel?: string;
}

/** Result content uses server-confirmed state and values supplied by its caller. */
export function BillingResultView({
  kind,
  title,
  description,
  rows = [],
  primaryAction,
  secondaryAction,
}: {
  kind: BillingResultKind;
  title: string;
  description: ReactNode;
  rows?: BillingResultRow[];
  primaryAction?: BillingResultAction;
  secondaryAction?: BillingResultAction;
}) {
  const artwork = kind === "pending" ? "payment-pending" : kind === "uncertain" ? "failed" : kind;

  return (
    <main className="flex flex-1 items-center justify-center px-5 pb-28 pt-4">
      <section
        aria-live="polite"
        className="mx-auto flex w-full max-w-[490px] flex-col items-center text-center"
      >
        <img
          src={`/images/billing-states/${artwork}.svg`}
          alt=""
          width={420}
          height={220}
          className="h-auto w-full max-w-[350px] sm:max-w-[395px]"
        />
        <h1 className="mt-4 text-[24px] font-extrabold leading-[1.2] tracking-[-0.028em] text-inkPrimary dark:text-darkInk sm:text-[28px]">
          {title}
        </h1>
        <p className="mt-2.5 max-w-[42ch] text-[14px] leading-relaxed text-inkSecondary dark:text-darkSecondary sm:text-[14.5px]">
          {description}
        </p>
        {rows.length > 0 && (
          <dl className="mt-6 w-full divide-y divide-hairline border-y border-hairline text-left text-[12.5px] dark:divide-darkHairline dark:border-darkHairline">
            {rows.map((row) => (
              <div key={row.label} className="flex items-center justify-between gap-4 py-2.5">
                <dt className="text-inkSecondary dark:text-darkSecondary">{row.label}</dt>
                <dd
                  className={`text-right font-bold tabular-nums text-inkPrimary dark:text-darkInk ${row.mono ? "font-mono text-[12px]" : ""}`}
                >
                  {row.value}
                </dd>
              </div>
            ))}
          </dl>
        )}
        {(primaryAction || secondaryAction) && (
          <div className="mt-7 flex w-full flex-col items-center justify-center gap-3 sm:w-auto sm:flex-row">
            {primaryAction && (
              <Button
                size="lg"
                className="w-full sm:w-auto"
                loading={primaryAction.loading}
                loadingLabel={primaryAction.loadingLabel ?? "Memproses…"}
                onClick={primaryAction.onClick}
              >
                {primaryAction.label}
              </Button>
            )}
            {secondaryAction && (
              <Button
                variant="ghost"
                size="lg"
                loading={secondaryAction.loading}
                loadingLabel="Memperbarui status"
                onClick={secondaryAction.onClick}
              >
                {secondaryAction.label}
              </Button>
            )}
          </div>
        )}
      </section>
    </main>
  );
}
