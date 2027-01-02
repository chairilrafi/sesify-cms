import * as React from "react";
import type { PublicTemplate, Vertical } from "@/features/registration/model";
import { TemplateThumbnail } from "@/features/registration/templateThumbnail";
import { PreviewFrame } from "@/features/registration/WebsitePreview";
import { Button } from "@/shared/Button";
import { Dialog } from "@/shared/Dialog";
import { IconEye } from "@/shared/icons";
import { StatePanel } from "@/shared/StatePanel";
import { LoadingState } from "@/shared/States";

const RECOMMENDED_BY_CATEGORY: Record<string, string> = {
  "padel-sports": "sporty",
  "pilates-yoga": "wellness",
  klinik: "clinical",
  "gym-fitness": "athletic",
  "wellness-spa": "daun-raga",
};

export function RegisterTemplateStep({
  businessName,
  category,
  vertical,
  items,
  selectedId,
  isPending,
  isError,
  busy,
  error,
  onRetry,
  onSelect,
  onBack,
  onSubmit,
}: {
  businessName: string;
  category: string;
  vertical: Vertical;
  items: PublicTemplate[];
  selectedId: string;
  isPending: boolean;
  isError: boolean;
  busy: boolean;
  error: string | null;
  onRetry: () => void;
  onSelect: (id: string) => void;
  onBack: () => void;
  onSubmit: () => void;
}) {
  const [preview, setPreview] = React.useState<PublicTemplate | null>(null);
  const selected = items.find((t) => t.id === selectedId) ?? items[0];

  return (
    <section className="auth-card !p-5 sm:!p-7">
      <div className="mb-6 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
        <div>
          <h1>Pilih template halaman publik</h1>
          <p className="auth-description">
            Klik ikon mata untuk melihat pratinjau langsung dengan nama{" "}
            <strong>{businessName || "perusahaan Anda"}</strong>.
          </p>
        </div>
        <span className="auth-description shrink-0">{items.length || 6} gaya visual</span>
      </div>

      {isPending ? (
        <LoadingState rows={3} />
      ) : isError ? (
        <StatePanel
          kind="error"
          title="Katalog gagal dimuat"
          description="Periksa koneksi lalu coba lagi."
          role="alert"
          action={
            <Button type="button" onClick={onRetry}>
              Coba lagi
            </Button>
          }
        />
      ) : !items.length ? (
        <StatePanel
          kind="empty"
          title="Template belum tersedia"
          description="Saat ini belum ada template yang dapat dipilih. Silakan periksa kembali nanti."
          action={
            <Button type="button" onClick={onRetry}>
              Muat ulang
            </Button>
          }
        />
      ) : (
        <div className="auth-template-grid">
          {items.map((t) => {
            const isSelected = selected?.id === t.id;
            const isRecommended = t.id === RECOMMENDED_BY_CATEGORY[category];
            return (
              <article key={t.id} className="auth-template" data-selected={isSelected}>
                <button
                  type="button"
                  className="block w-full text-left"
                  onClick={() => onSelect(t.id)}
                  aria-label={`Pilih template ${t.title}`}
                >
                  <TemplateThumbnail id={t.id} />
                  <div className="auth-template-info">
                    <div className="flex items-center justify-between gap-2">
                      <h2>{t.title}</h2>
                      {isSelected ? (
                        <small className="auth-link shrink-0 text-[10.5px]">✓ Dipilih</small>
                      ) : isRecommended ? (
                        <small className="shrink-0 text-[10.5px] font-medium text-inkSecondary dark:text-darkSecondary">
                          Direkomendasikan
                        </small>
                      ) : null}
                    </div>
                    <p>{t.description}</p>
                  </div>
                </button>
                <button
                  type="button"
                  className="auth-preview-eye absolute grid place-items-center"
                  aria-label={`Pratinjau ${t.title}`}
                  onClick={() => setPreview(t)}
                >
                  <IconEye size={16} />
                </button>
              </article>
            );
          })}
        </div>
      )}

      {error ? (
        <p role="alert" className="auth-error mt-4">
          {error}
        </p>
      ) : null}

      <div className="mt-7 flex items-center justify-between gap-4">
        <button type="button" className="auth-back" onClick={onBack}>
          ← Kembali
        </button>
        <Button
          type="button"
          className="auth-primary max-w-[320px]"
          disabled={!selected || busy}
          loading={busy}
          loadingLabel="Menyiapkan workspace"
          onClick={onSubmit}
        >
          Lanjut ke Pilih Paket &amp; Pembayaran →
        </Button>
      </div>

      <Dialog
        open={!!preview}
        onClose={() => setPreview(null)}
        title={preview ? `Pratinjau ${preview.title}` : "Pratinjau Template"}
        size="xl"
      >
        {preview ? (
          <PreviewFrame
            template={preview}
            businessName={businessName || "Nama Venue Anda"}
            color={preview.primary_color}
            vertical={vertical}
            mobile={false}
          />
        ) : null}
      </Dialog>
    </section>
  );
}
