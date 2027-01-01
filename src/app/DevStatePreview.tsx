import { useState } from "react";
import { DevStateScenarios } from "@/app/DevStateScenarios";
import { Button } from "@/shared/Button";
import { Card } from "@/shared/Card";
import { Spinner } from "@/shared/Spinner";
import { StatePanel } from "@/shared/StatePanel";
import { LoadingState, StatSkeleton } from "@/shared/States";

const examples = [
  {
    kind: "empty",
    title: "Belum ada resource",
    description: "Tambahkan resource pertama untuk mulai menerima booking.",
    action: "Tambah resource",
  },
  {
    kind: "empty",
    title: "Tidak ada hasil",
    description: "Coba ubah kata kunci atau reset filter.",
    action: "Reset filter",
  },
  {
    kind: "error",
    title: "Gagal memuat data",
    description: "Data belum bisa ditampilkan. Silakan coba lagi.",
    action: "Coba lagi",
  },
  {
    kind: "access",
    title: "Akses dibatasi",
    description: "Akun Anda tidak memiliki akses ke halaman ini.",
    action: "Kembali",
  },
  {
    kind: "missing",
    title: "Halaman tidak ditemukan",
    description: "Halaman mungkin sudah dipindahkan atau tidak tersedia.",
    action: "Ke dashboard",
  },
  {
    kind: "offline",
    title: "Tidak ada koneksi",
    description: "Periksa koneksi internet Anda dan coba lagi.",
    action: "Coba lagi",
  },
  {
    kind: "limit",
    title: "Terlalu banyak permintaan",
    description: "Tunggu sebentar sebelum mencoba kembali.",
    action: "Coba lagi",
  },
  {
    kind: "expired",
    title: "Sesi berakhir",
    description: "Silakan masuk kembali untuk melanjutkan.",
    action: "Masuk",
  },
] as const;

export default function DevStatePreview() {
  const [notice, setNotice] = useState("");
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-[26px] font-bold text-inkPrimary dark:text-darkInk">
          Preview state CMS
        </h1>
        <p className="mt-1 text-sm text-inkSecondary dark:text-darkSecondary">
          Data contoh untuk review desain. Tombol hanya menampilkan respons preview.
        </p>
      </header>
      <p role="status" className="min-h-5 text-xs text-inkSecondary dark:text-darkSecondary">
        {notice}
      </p>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {examples.map((item) => (
          <StatePanel
            key={item.title}
            {...item}
            action={
              <Button variant="secondary" onClick={() => setNotice(`Preview: ${item.action}`)}>
                {item.action}
              </Button>
            }
          />
        ))}
      </div>
      <h2 className="text-lg font-bold text-inkPrimary dark:text-darkInk">
        State ringkas dan loading
      </h2>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <StatePanel
          kind="empty"
          compact
          title="Belum ada booking"
          description="Booking baru akan muncul di sini."
        />
        <StatePanel
          kind="error"
          compact
          title="Gagal memuat jadwal"
          description="Coba muat ulang bagian ini."
          action={
            <Button variant="secondary" onClick={() => setNotice("Preview: coba lagi")}>
              Coba lagi
            </Button>
          }
        />
        <StatSkeleton />
        <Card>
          <p className="mb-4 text-sm font-semibold">Memuat tabel</p>
          <LoadingState rows={4} />
        </Card>
        <Card>
          <p className="mb-4 text-sm font-semibold">Menyimpan</p>
          <Button
            disabled
            aria-label="Sedang menyimpan"
            aria-busy="true"
            className="w-10 disabled:opacity-100"
          >
            <Spinner />
          </Button>
        </Card>
      </div>
      <DevStateScenarios />
    </div>
  );
}
