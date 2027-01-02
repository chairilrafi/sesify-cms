import { clsx } from "clsx";
import * as React from "react";
import { twMerge } from "tailwind-merge";
import { Button } from "@/shared/Button";
import { FilterDropdown } from "@/shared/FilterDropdown";
import { ActionIconButton, HoverActions } from "@/shared/HoverActions";
import { Pagination } from "@/shared/Pagination";
import { SearchInput } from "@/shared/SearchInput";
import { EmptyState, ErrorState, LoadingState } from "@/shared/States";
import { type ViewMode, ViewToggle } from "@/shared/ViewToggle";

export interface DataColumn<T> {
  key: string;
  header: React.ReactNode;
  cell: (row: T) => React.ReactNode;
  align?: "left" | "center" | "right";
  className?: string;
}

export interface RowAction {
  label: string;
  icon: React.ReactNode;
  onClick?: () => void;
  /** Tautan eksternal (membuka tab baru) — pengganti onClick. */
  href?: string;
  tone?: "default" | "danger";
  disabled?: boolean;
  hidden?: boolean;
}

export interface DataTableFilter {
  kind: "pills" | "dropdown";
  ariaLabel: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string; dotColor?: string }[];
  placeholder?: string;
  icon?: React.ReactNode;
}

export interface DataTableProps<T extends object> {
  columns: DataColumn<T>[];
  rows: T[];
  getRowId?: (row: T) => string;
  isLoading?: boolean;
  error?: boolean;
  errorDetail?: unknown;
  onRetry?: () => void;
  search?: {
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    ariaLabel?: string;
  };
  filters?: DataTableFilter[];
  onReset?: () => void;
  /** Kolom aksi cepat terakhir (ghost icon, muncul saat hover). */
  actions?: (row: T) => RowAction[];
  onRowClick?: (row: T) => void;
  pagination?: {
    page: number;
    pageSize: number;
    total: number;
    onPageChange: (page: number) => void;
    onPageSizeChange?: (size: number) => void;
    info?: string;
  };
  empty?: {
    icon?: React.ReactNode;
    title: string;
    hint?: string;
    action?: React.ReactNode;
  };
  /** Tampilan kartu untuk view grid. */
  grid?: {
    render: (row: T) => React.ReactNode;
    className?: string;
  };
  view?: { value: ViewMode; onChange: (value: ViewMode) => void };
  tableClassName?: string;
  className?: string;
}

/**
 * Tabel generik SSOT (gaya kova): toolbar (search + pill/dropdown filter +
 * view toggle) → tabel/grid → pagination, dengan state loading/error/empty
 * dan kolom "Aksi" ghost yang muncul saat hover. Halaman cukup kirim columns,
 * rows, filter/search callback, dan aksi baris.
 */
export function DataTable<T extends object>({
  columns,
  rows,
  getRowId,
  isLoading,
  error,
  errorDetail,
  onRetry,
  search,
  filters,
  onReset,
  actions,
  onRowClick,
  pagination,
  empty,
  grid,
  view,
  tableClassName,
  className,
}: DataTableProps<T>) {
  const hasToolbar = Boolean(search || filters?.length || onReset || view);

  const total = pagination?.total ?? rows.length;
  const page = pagination?.page ?? 1;
  const pageSize = pagination?.pageSize ?? (rows.length || 1);
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);

  const showGrid = view?.value === "grid" && Boolean(grid);

  return (
    <div className={twMerge(clsx("space-y-4", className))}>
      {hasToolbar ? (
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {search ? (
              <SearchInput
                value={search.value}
                onChange={search.onChange}
                placeholder={search.placeholder}
                ariaLabel={search.ariaLabel}
                className="w-full sm:w-72"
              />
            ) : null}
            {filters
              ?.filter((f) => f.kind === "dropdown")
              .map((f) => (
                <FilterDropdown
                  key={f.ariaLabel}
                  ariaLabel={f.ariaLabel}
                  placeholder={f.placeholder ?? "Semua"}
                  icon={f.icon}
                  value={f.value}
                  onChange={f.onChange}
                  options={f.options.filter((o) => o.value)}
                />
              ))}
            {onReset ? (
              <Button size="xs" variant="ghost" onClick={onReset}>
                Reset
              </Button>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {filters
              ?.filter((f) => f.kind === "pills")
              .map((f) => (
                <div key={f.ariaLabel} className="flex flex-wrap items-center gap-1.5">
                  {f.options.map((o) => {
                    const active = f.value === o.value;
                    return (
                      <button
                        key={o.value || "__all"}
                        type="button"
                        aria-pressed={active}
                        onClick={() => f.onChange(o.value)}
                        className={clsx(
                          "rounded-full px-3.5 py-1.5 text-[12px] font-semibold transition-all",
                          active
                            ? "bg-accent text-on-accent"
                            : "bg-subtle dark:bg-darkSubtle text-inkSecondary dark:text-darkSecondary hover:text-inkPrimary dark:hover:text-white",
                        )}
                      >
                        {o.label}
                      </button>
                    );
                  })}
                </div>
              ))}
            {view && grid ? <ViewToggle value={view.value} onChange={view.onChange} /> : null}
          </div>
        </div>
      ) : null}

      {error ? (
        <ErrorState error={errorDetail} onRetry={onRetry} />
      ) : isLoading ? (
        <LoadingState rows={5} />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={onReset ? undefined : empty?.icon}
          title={onReset ? "Tidak ada hasil" : (empty?.title ?? "Belum ada data")}
          hint={onReset ? "Coba ubah pencarian atau reset filter." : empty?.hint}
          action={
            onReset ? (
              <Button variant="secondary" onClick={onReset}>
                Reset filter
              </Button>
            ) : (
              empty?.action
            )
          }
        />
      ) : showGrid && grid ? (
        <div
          className={twMerge(
            clsx("grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3", grid.className),
          )}
        >
          {rows.map((row) => (
            <React.Fragment key={getRowId?.(row) ?? String((row as { id?: unknown }).id ?? "")}>
              {grid.render(row)}
            </React.Fragment>
          ))}
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table
              className={twMerge(
                clsx("w-full min-w-[640px] border-collapse text-left text-[13px]", tableClassName),
              )}
            >
              <thead>
                <tr className="border-b border-hairline dark:border-darkHairline">
                  {columns.map((col) => (
                    <th
                      key={col.key}
                      scope="col"
                      className={twMerge(
                        clsx(
                          "whitespace-nowrap px-3 pb-3 first:pl-0 text-[11px] font-semibold uppercase tracking-wider text-inkSecondary dark:text-darkSecondary",
                          !actions && "last:pr-0",
                          col.align === "right" && "text-right",
                          col.align === "center" && "text-center",
                          col.className,
                        ),
                      )}
                    >
                      {col.header}
                    </th>
                  ))}
                  {actions ? (
                    <th
                      scope="col"
                      className="whitespace-nowrap pb-3 pl-3 text-right text-[11px] font-semibold uppercase tracking-wider text-inkSecondary dark:text-darkSecondary"
                    >
                      Aksi
                    </th>
                  ) : null}
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline dark:divide-darkHairline">
                {rows.map((row) => {
                  const id = getRowId?.(row) ?? String((row as { id?: unknown }).id ?? "");
                  const rowActions = actions?.(row).filter((a) => !a.hidden) ?? [];
                  const clickable = Boolean(onRowClick);
                  return (
                    <tr
                      key={id}
                      onClick={
                        clickable
                          ? (event) => {
                              if ((event.target as HTMLElement).closest("[data-row-action]"))
                                return;
                              onRowClick?.(row);
                            }
                          : undefined
                      }
                      className={clsx(
                        "group transition-colors ease-soft hover:bg-subtle/70 dark:hover:bg-darkSubtle/60",
                        clickable &&
                          "cursor-pointer focus-visible:relative focus-visible:z-10 focus-visible:bg-subtle/70 dark:focus-visible:bg-darkSubtle/60",
                      )}
                    >
                      {columns.map((col) => (
                        <td
                          key={col.key}
                          className={twMerge(
                            clsx(
                              "px-3 py-3.5 first:pl-0 text-inkPrimary dark:text-darkInk",
                              !actions && "last:pr-0",
                              col.align === "right" && "text-right tabular-nums",
                              col.align === "center" && "text-center",
                              col.className,
                            ),
                          )}
                        >
                          {col.cell(row)}
                        </td>
                      ))}
                      {actions ? (
                        <td className="py-3.5 pl-3 text-right">
                          <div data-row-action>
                            <HoverActions className="justify-end">
                              {rowActions.map((a) => (
                                <ActionIconButton
                                  key={a.label}
                                  label={a.label}
                                  icon={a.icon}
                                  tone={a.tone}
                                  disabled={a.disabled}
                                  href={a.href}
                                  onClick={a.onClick}
                                />
                              ))}
                            </HoverActions>
                          </div>
                        </td>
                      ) : null}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {pagination ? (
            <Pagination
              page={page}
              totalPages={totalPages}
              onPageChange={pagination.onPageChange}
              rowsPerPage={pagination.onPageSizeChange ? pageSize : undefined}
              onRowsPerPageChange={pagination.onPageSizeChange}
              info={pagination.info ?? `${from} – ${to} dari ${total}`}
            />
          ) : null}
        </>
      )}
    </div>
  );
}
