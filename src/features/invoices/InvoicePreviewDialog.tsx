import * as React from "react";
import { Button } from "@/shared/Button";
import { Dialog } from "@/shared/Dialog";
import { IconExternal, IconPrinter } from "@/shared/icons";
import { ErrorState, LoadingState } from "@/shared/States";

export function InvoicePreviewDialog({
  open,
  title,
  html,
  loading,
  error,
  onClose,
}: {
  open: boolean;
  title: string;
  html: string | null;
  loading?: boolean;
  error?: string | null;
  onClose: () => void;
}) {
  const iframeRef = React.useRef<HTMLIFrameElement>(null);

  const handlePrint = () => {
    iframeRef.current?.contentWindow?.focus();
    iframeRef.current?.contentWindow?.print();
  };

  const handleOpenTab = () => {
    if (!html) return;
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    window.open(url, "_blank", "noopener,noreferrer");
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="xl"
      title={title}
      description="Pratinjau dokumen invoice ukuran A4 siap cetak atau simpan PDF."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Tutup
          </Button>
          <Button
            variant="secondary"
            leadingIcon={<IconExternal size={14} />}
            disabled={!html || loading}
            onClick={handleOpenTab}
          >
            Buka Tab Baru
          </Button>
          <Button
            leadingIcon={<IconPrinter size={14} />}
            disabled={!html || loading}
            onClick={handlePrint}
          >
            Cetak / Simpan PDF
          </Button>
        </>
      }
    >
      {loading ? (
        <LoadingState rows={6} />
      ) : error ? (
        <ErrorState
          title="Pratinjau invoice gagal dimuat"
          hint="Tutup dan coba buka kembali invoice."
        />
      ) : html ? (
        <div className="overflow-hidden rounded-[14px] border border-hairline dark:border-darkHairline bg-white">
          <iframe
            ref={iframeRef}
            title={title}
            srcDoc={html}
            className="h-[68vh] w-full border-0"
            sandbox="allow-same-origin allow-modals"
          />
        </div>
      ) : null}
    </Dialog>
  );
}
