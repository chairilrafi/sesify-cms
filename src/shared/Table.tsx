import { clsx } from "clsx";
import type * as React from "react";
import { twMerge } from "tailwind-merge";

type Align = "left" | "right" | "center";

export function Table({
  head,
  children,
  className,
  align,
}: {
  head: string[];
  children: React.ReactNode;
  className?: string;
  /** Perataan per kolom; default semua kiri. */
  align?: Align[];
}) {
  const aligns: Align[] = align ?? head.map(() => "left");
  return (
    <div className={twMerge(clsx("overflow-x-auto rounded-[24px]", className))}>
      <table className="w-full min-w-[640px] border-collapse text-left text-[13px]">
        <thead>
          <tr className="border-b border-hairline dark:border-darkHairline">
            {head.map((h, i) => (
              <th
                key={h}
                className={clsx(
                  "whitespace-nowrap px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-inkSecondary dark:text-darkSecondary",
                  aligns[i] === "right" && "text-right",
                  aligns[i] === "center" && "text-center",
                )}
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-hairline dark:divide-darkHairline">{children}</tbody>
      </table>
    </div>
  );
}

export function Tr({
  children,
  className,
  onClick,
}: {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
}) {
  return (
    <tr
      onClick={onClick}
      className={twMerge(
        clsx(
          "group transition-colors ease-soft hover:bg-subtle/70 dark:hover:bg-darkSubtle/60",
          onClick && "cursor-pointer",
          className,
        ),
      )}
    >
      {children}
    </tr>
  );
}

export function Td({
  children,
  className,
  align = "left",
  mono = false,
}: {
  children: React.ReactNode;
  className?: string;
  align?: Align;
  mono?: boolean;
}) {
  return (
    <td
      className={twMerge(
        clsx(
          "px-4 py-3 text-inkPrimary dark:text-darkInk",
          align === "right" && "text-right tabular-nums",
          align === "center" && "text-center",
          mono && "font-mono text-xs text-inkSecondary dark:text-darkSecondary",
          className,
        ),
      )}
    >
      {children}
    </td>
  );
}

export function TableEmpty({ children }: { children: React.ReactNode }) {
  return (
    <tr>
      <td
        colSpan={99}
        className="px-4 py-8 text-center text-xs text-inkSecondary dark:text-darkSecondary"
      >
        {children}
      </td>
    </tr>
  );
}
