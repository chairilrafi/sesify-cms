import { clsx } from "clsx";
import { Button } from "@/shared/Button";
import { FilterDropdown } from "@/shared/FilterDropdown";

const PAGE_SIZE_OPTIONS = [10, 20, 50, 100].map((n) => ({ value: String(n), label: String(n) }));

export interface PaginationProps {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  /** Baris info di kiri, mis. "1–10 dari 128 booking". */
  info?: string;
  rowsPerPage?: number;
  onRowsPerPageChange?: (n: number) => void;
  className?: string;
}

/** Jendela nomor halaman dengan ellipsis — maksimal 7 elemen. */
function pageWindow(page: number, total: number): (number | "…")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = new Set<number>([1, total, page - 1, page, page + 1]);
  const sorted = [...pages].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
  const out: (number | "…")[] = [];
  let prev = 0;
  for (const p of sorted) {
    if (p - prev > 1) out.push("…");
    out.push(p);
    prev = p;
  }
  return out;
}

export function Pagination({
  page,
  totalPages,
  onPageChange,
  info,
  rowsPerPage,
  onRowsPerPageChange,
  className,
}: PaginationProps) {
  const total = Math.max(1, totalPages);
  const win = pageWindow(page, total);

  return (
    <div
      className={clsx(
        "flex flex-wrap items-center justify-between gap-3 border-t border-hairline dark:border-darkHairline pt-3",
        className,
      )}
    >
      <div className="flex flex-wrap items-center gap-3">
        {info ? (
          <span className="tabular-nums text-[11.5px] text-inkSecondary dark:text-darkSecondary">
            {info}
          </span>
        ) : null}
        {rowsPerPage !== undefined && onRowsPerPageChange ? (
          <div className="flex items-center gap-1.5 text-[12px] text-inkSecondary dark:text-darkSecondary">
            <span>Tampilkan</span>
            <FilterDropdown
              value={String(rowsPerPage)}
              onChange={(v) => onRowsPerPageChange(Number(v))}
              options={PAGE_SIZE_OPTIONS}
              placeholder={String(rowsPerPage)}
              ariaLabel="Jumlah baris per halaman"
              hideEmptyOption
            />
          </div>
        ) : null}
      </div>

      <div className="flex items-center gap-1">
        <Button
          variant="ghost"
          size="sm"
          className="h-7 w-7 rounded-full px-0"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          aria-label="Halaman sebelumnya"
        >
          ‹
        </Button>
        {win.map((p, i) =>
          p === "…" ? (
            <span key={`dots-${i}`} className="px-1 text-xs text-inkMuted">
              …
            </span>
          ) : (
            <Button
              key={p}
              variant={p === page ? "primary" : "ghost"}
              size="sm"
              className="h-7 w-7 rounded-full px-0 tabular-nums"
              aria-current={p === page ? "page" : undefined}
              onClick={() => onPageChange(p)}
            >
              {p}
            </Button>
          ),
        )}
        <Button
          variant="ghost"
          size="sm"
          className="h-7 w-7 rounded-full px-0"
          disabled={page >= total}
          onClick={() => onPageChange(page + 1)}
          aria-label="Halaman berikutnya"
        >
          ›
        </Button>
      </div>
    </div>
  );
}
