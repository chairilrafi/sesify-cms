import { useState } from "react";
import { Button } from "@/shared/Button";
import { Card } from "@/shared/Card";
import { Input } from "@/shared/Input";
import { IconCheck } from "@/shared/icons";
import { Spinner } from "@/shared/Spinner";
import { StatePanel } from "@/shared/StatePanel";
import { LoadingState, StatSkeleton } from "@/shared/States";

/** Contoh interaksi lokal untuk membandingkan state sebelum integrasi. */
export function DevStateScenarios() {
  const [filter, setFilter] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [partialError, setPartialError] = useState(true);
  const [name, setName] = useState("Lapangan A");
  const [result, setResult] = useState<"idle" | "error" | "success">("idle");

  return (
    <section className="space-y-4">
      <h2 className="text-lg font-bold text-inkPrimary dark:text-darkInk">
        Simulasi halaman dan interaksi
      </h2>
      <Card>
        <div
          role="status"
          aria-busy="true"
          aria-label="Contoh memuat halaman"
          className="space-y-5"
        >
          <div className="h-6 w-44 rounded-lg shimmer-bg" />
          <div className="h-3 w-64 max-w-full rounded-full shimmer-bg" />
          <div className="grid gap-3 sm:grid-cols-3">
            {[0, 1, 2].map((id) => (
              <StatSkeleton key={id} />
            ))}
          </div>
          <LoadingState rows={3} />
        </div>
      </Card>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-bold">Tabel dan filter</h3>
            <Button variant="secondary" onClick={() => setFilter(!filter)}>
              {filter ? "Tampilkan data" : "Simulasi filter kosong"}
            </Button>
          </div>
          {filter ? (
            <StatePanel
              kind="empty"
              compact
              title="Tidak ada hasil"
              description="Tidak ada booking yang cocok dengan filter."
              action={
                <Button variant="secondary" onClick={() => setFilter(false)}>
                  Reset filter
                </Button>
              }
            />
          ) : (
            <p className="rounded-[14px] bg-subtle p-4 text-sm dark:bg-darkSubtle">
              BK-001 · Lapangan A · Lunas
            </p>
          )}
        </Card>
        <Card>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-bold">Refresh data</h3>
            <Button variant="secondary" onClick={() => setRefreshing(!refreshing)}>
              {refreshing ? "Selesaikan refresh" : "Simulasi refresh"}
            </Button>
          </div>
          <div
            aria-busy={refreshing}
            className="rounded-[14px] bg-subtle p-4 text-sm dark:bg-darkSubtle"
          >
            <p className="text-xs font-medium text-inkSecondary dark:text-darkSecondary">
              Booking hari ini
            </p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-inkPrimary dark:text-darkInk">
              12
            </p>
            {refreshing && (
              <p
                role="status"
                className="mt-3 inline-flex items-center gap-2 rounded-full bg-surface px-2.5 py-1 text-xs font-medium text-inkSecondary dark:bg-darkCard dark:text-darkSecondary"
              >
                <Spinner className="h-3 w-3 text-[var(--chart-1)]" /> Memperbarui data
              </p>
            )}
          </div>
        </Card>
        <Card>
          <h3 className="mb-4 font-bold">Error sebagian</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-[14px] bg-subtle p-4 text-sm dark:bg-darkSubtle">
              Omset: Rp 1.200.000
            </div>
            {partialError ? (
              <StatePanel
                kind="error"
                compact
                title="Jadwal gagal dimuat"
                description="Data lain tetap tersedia."
                action={
                  <Button variant="secondary" onClick={() => setPartialError(false)}>
                    Coba lagi
                  </Button>
                }
              />
            ) : (
              <div
                role="status"
                className="rounded-[14px] bg-subtle p-4 text-sm dark:bg-darkSubtle"
              >
                Jadwal berhasil dimuat
              </div>
            )}
          </div>
        </Card>
        <Card>
          <h3 className="mb-4 font-bold">Mutasi dan input</h3>
          <form className="space-y-3" onSubmit={(event) => event.preventDefault()}>
            <label htmlFor="preview-name" className="block text-sm">
              Nama resource
            </label>
            <Input
              id="preview-name"
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                setResult("idle");
              }}
            />
            {result === "error" && (
              <div role="alert">
                <StatePanel
                  kind="error"
                  compact
                  title="Gagal menyimpan"
                  description="Isian tetap tersedia. Silakan coba lagi."
                />
              </div>
            )}
            {result === "success" && (
              <p
                role="status"
                className="flex items-center gap-2 rounded-[14px] bg-[var(--status-ok-bg)] px-3 py-2.5 text-sm font-medium text-[var(--status-ok-fg)]"
              >
                <IconCheck size={16} aria-hidden="true" />
                Resource berhasil disimpan.
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="secondary" onClick={() => setResult("error")}>
                Simulasi gagal
              </Button>
              <Button type="button" onClick={() => setResult("success")}>
                Simulasi sukses
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </section>
  );
}
