import { useQuery } from "@tanstack/react-query";
import * as React from "react";
import { api } from "@/lib/api";
import { Button } from "@/shared/Button";
import { Card } from "@/shared/Card";
import { IconCheck, IconCopy, IconLink } from "@/shared/icons";
import { PageHeader } from "@/shared/PageHeader";
import { ErrorState, LoadingState } from "@/shared/States";
import { useToast } from "@/shared/Toast";

export default function ShareQRPage() {
  const { toast } = useToast();
  const [copied, setCopied] = React.useState(false);

  const settingsQ = useQuery({
    queryKey: ["tenant-settings-qr"],
    queryFn: async () => {
      const res = await api.get("/api/tenant/v1/settings");
      return res.data as { slug?: string; name?: string; custom_domain?: string };
    },
  });

  const slug = settingsQ.data?.slug ?? "";
  const name = settingsQ.data?.name ?? "Venue Anda";
  const customDomain = settingsQ.data?.custom_domain?.trim();
  const bookingUrl = customDomain ? `https://${customDomain}` : `https://${slug}.sesify.id`;
  const qrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=320x320&margin=12&data=${encodeURIComponent(bookingUrl)}`;

  async function copyUrl() {
    try {
      await navigator.clipboard.writeText(bookingUrl);
      setCopied(true);
      toast({ title: "Link booking disalin" });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast({ title: "Gagal menyalin link", tone: "danger" });
    }
  }

  if (settingsQ.isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Poster QR Booking" description="Cetak QR untuk meja kasir & story IG." />
        <LoadingState rows={3} />
      </div>
    );
  }

  if (settingsQ.isError || (!slug && !customDomain)) {
    return (
      <div className="space-y-6">
        <PageHeader title="Poster QR Booking" />
        <ErrorState
          error={settingsQ.error}
          title="Link booking belum dapat dimuat"
          onRetry={() => void settingsQ.refetch()}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Poster QR Booking"
        description="Bagikan link atau cetak kartu QR agar tamu bisa langsung booking tanpa chat WA."
        actions={
          <Button type="button" onClick={() => window.print()}>
            Cetak Poster
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="flex flex-col items-center justify-center gap-4 p-8 text-center print:border-0 print:shadow-none">
          <p className="text-xs font-semibold uppercase tracking-widest text-ink-muted">
            Booking Online
          </p>
          <h2 className="text-2xl font-bold text-ink">{name}</h2>
          <img
            src={qrSrc}
            alt={`QR Code ${bookingUrl}`}
            className="h-64 w-64 rounded-2xl border border-line bg-white p-3"
          />
          <p className="text-sm font-mono text-ink-muted">{bookingUrl}</p>
          <p className="max-w-xs text-xs text-ink-muted">
            Scan untuk cek jadwal kosong, pilih slot, dan konfirmasi booking langsung.
          </p>
        </Card>

        <Card className="space-y-4 p-6 print:hidden">
          <h3 className="text-base font-bold text-ink">Link Website Booking</h3>
          <div className="flex items-center gap-2 rounded-xl border border-line bg-surface-muted px-3 py-2.5">
            <IconLink className="h-4 w-4 shrink-0 text-ink-muted" />
            <span className="truncate text-sm font-mono text-ink">{bookingUrl}</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="secondary" onClick={() => void copyUrl()}>
              {copied ? <IconCheck className="h-4 w-4" /> : <IconCopy className="h-4 w-4" />}
              {copied ? "Tersalin" : "Salin Link"}
            </Button>
            <a
              href={bookingUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center rounded-xl border border-line px-4 py-2 text-sm font-medium text-ink hover:bg-surface-muted"
            >
              Buka Website
            </a>
          </div>
          <p className="text-xs text-ink-muted">
            Tips: letakkan hasil cetak QR di meja kasir, pintu studio, atau jadikan stiker IG Story.
          </p>
        </Card>
      </div>
    </div>
  );
}
