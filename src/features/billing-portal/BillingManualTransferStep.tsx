import * as React from "react";
import type { ManualBankAccount, ManualInstructions } from "@/features/subscription/service";
import { DropArea } from "@/shared/ImageDropzone";
import { IconBuilding, IconCheck, IconChevronDown, IconCopy } from "@/shared/icons";
import { formatBillingIDR } from "./BillingPlanViews";

function resolveAccounts(manual?: ManualInstructions): ManualBankAccount[] {
  if (!manual) return [];
  if (manual.accounts && manual.accounts.length > 0) return manual.accounts;
  if (!manual.bank_account_no.trim()) return [];
  return [
    {
      id: "default-bank",
      bank_name: manual.bank_name || "Transfer Bank",
      account_number: manual.bank_account_no,
      account_name: manual.bank_account_name || "",
      logo_url: "",
      is_active: true,
      sort_order: 0,
    },
  ];
}

export function BillingManualTransferStep({
  manual,
  total,
  proofFile,
  onSelectProof,
  onRemoveProof,
}: {
  manual?: ManualInstructions;
  total: number;
  proofFile: File | null;
  onSelectProof: (files: File[]) => void;
  onRemoveProof: () => void;
}) {
  const accounts = React.useMemo(() => resolveAccounts(manual), [manual]);
  const [selectedId, setSelectedId] = React.useState<string | null>(accounts[0]?.id ?? null);
  const [copiedId, setCopiedId] = React.useState<string | null>(null);
  const [copyError, setCopyError] = React.useState("");
  const [fileError, setFileError] = React.useState("");

  React.useEffect(() => {
    if (
      accounts.length > 0 &&
      selectedId !== "" &&
      !accounts.some((acc) => acc.id === selectedId)
    ) {
      setSelectedId(accounts[0].id);
    }
  }, [accounts, selectedId]);

  function handleFiles(files: File[]) {
    const file = files[0];
    if (!file) return;
    if (
      !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
      file.size === 0 ||
      file.size > 5 * 1024 * 1024
    ) {
      setFileError("Pilih file JPG, PNG, atau WebP yang tidak kosong dan maksimal 5 MB.");
      return;
    }
    setFileError("");
    onSelectProof(files);
  }

  async function copyAccount(account: ManualBankAccount) {
    try {
      await navigator.clipboard.writeText(account.account_number.replace(/\s+/g, ""));
      setCopyError("");
      setCopiedId(account.id);
      window.setTimeout(() => setCopiedId((curr) => (curr === account.id ? null : curr)), 1800);
    } catch {
      setCopiedId(null);
      setCopyError("Nomor rekening tidak dapat disalin. Silakan salin secara manual.");
    }
  }

  return (
    <div className="space-y-5">
      <section className="space-y-4 rounded-[24px] border border-hairline bg-surface p-5 shadow-card dark:border-darkHairline dark:bg-darkCard sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="text-[14.5px] font-bold">Rekening Tujuan</h2>
            <p className="mt-0.5 text-xs text-inkSecondary dark:text-darkSecondary">
              Transfer tepat sejumlah{" "}
              <strong className="tabular-nums text-inkPrimary dark:text-darkInk">
                {formatBillingIDR(total)}
              </strong>{" "}
              ke salah satu rekening di bawah.
            </p>
          </div>
        </div>

        <div className="rounded-[16px] bg-subtle px-4 py-4 dark:bg-darkSubtle">
          <h3 className="text-[12px] font-bold text-inkPrimary dark:text-darkInk">
            Cara pembayaran
          </h3>
          <ol className="mt-3 grid gap-3 sm:grid-cols-3 sm:gap-4">
            {[
              "Pilih bank dan salin nomor rekening.",
              "Transfer sesuai total pembayaran.",
              "Unggah bukti transfer di bawah.",
            ].map((instruction, index) => (
              <li
                key={instruction}
                className="flex items-start gap-2 text-[12px] leading-relaxed text-inkSecondary dark:text-darkSecondary"
              >
                <span
                  aria-hidden="true"
                  className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-hairline bg-surface text-[10px] font-bold text-inkPrimary dark:border-darkHairline dark:bg-darkCard dark:text-darkInk"
                >
                  {index + 1}
                </span>
                <span>{instruction}</span>
              </li>
            ))}
          </ol>
        </div>

        <div className="space-y-2.5">
          {accounts.map((acc) => {
            const active = acc.id === selectedId;
            return (
              <div
                key={acc.id}
                className={`overflow-hidden rounded-[16px] border transition ${active ? "border-inkMuted dark:border-darkSecondary" : "border-hairline hover:border-inkMuted dark:border-darkHairline"}`}
              >
                <button
                  type="button"
                  aria-expanded={active}
                  onClick={() => setSelectedId(active ? "" : acc.id)}
                  className="flex w-full items-center gap-3 px-4 py-3.5 text-left focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-inkPrimary dark:focus-visible:outline-limeAccent"
                >
                  {acc.logo_url ? (
                    <img
                      src={acc.logo_url}
                      alt={`Logo ${acc.bank_name}`}
                      className="h-8 w-11 shrink-0 object-contain"
                    />
                  ) : (
                    <span className="flex h-8 w-11 shrink-0 items-center justify-center text-inkSecondary dark:text-darkSecondary">
                      <IconBuilding size={14} />
                    </span>
                  )}

                  <span className="min-w-0 flex-1 text-[13px] font-bold text-inkPrimary dark:text-darkInk">
                    {acc.bank_name}
                  </span>
                  <span
                    className={`text-inkSecondary transition-transform dark:text-darkSecondary ${active ? "rotate-180" : ""}`}
                  >
                    <IconChevronDown size={16} />
                  </span>
                </button>
                {active ? (
                  <div className="border-t border-hairline bg-subtle/60 px-4 py-4 dark:border-darkHairline dark:bg-darkSubtle/60">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <p className="text-[11.5px] text-inkSecondary dark:text-darkSecondary">
                          Nomor rekening
                        </p>
                        <p className="break-all font-mono text-[18px] font-bold tracking-[0.04em] tabular-nums text-inkPrimary dark:text-darkInk sm:text-[20px]">
                          {acc.account_number}
                        </p>
                        {acc.account_name ? (
                          <p className="text-[12px] text-inkSecondary dark:text-darkSecondary">
                            a.n. {acc.account_name}
                          </p>
                        ) : null}
                      </div>
                      <button
                        type="button"
                        onClick={() => void copyAccount(acc)}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-hairline bg-surface px-3.5 py-2 text-[11.5px] font-semibold text-inkPrimary hover:bg-canvas dark:border-darkHairline dark:bg-darkCard dark:text-darkInk dark:hover:bg-darkSubtle"
                      >
                        {copiedId === acc.id ? <IconCheck size={13} /> : <IconCopy size={13} />}
                        {copiedId === acc.id ? "Nomor tersalin" : "Salin nomor"}
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
        {copyError ? (
          <p role="alert" className="text-xs text-danger">
            {copyError}
          </p>
        ) : null}

        {manual?.payment_note ? (
          <p className="rounded-[12px] bg-subtle px-3.5 py-2.5 text-[12px] text-inkSecondary dark:bg-darkSubtle dark:text-darkSecondary">
            {manual.payment_note}
          </p>
        ) : null}
      </section>

      <section className="space-y-4 rounded-[24px] border border-hairline bg-surface p-5 shadow-card dark:border-darkHairline dark:bg-darkCard sm:p-6">
        <div>
          <h2 className="text-[14.5px] font-bold">
            Unggah Bukti Transfer <span className="text-danger">*</span>
          </h2>
          <p className="mt-0.5 text-xs text-inkSecondary dark:text-darkSecondary">
            Wajib diunggah sebelum permintaan dikirim untuk diverifikasi admin.
          </p>
        </div>
        <DropArea onFiles={handleFiles} hint="JPG · PNG · WebP, maksimal 5 MB" />
        {fileError ? (
          <p role="alert" className="text-xs text-danger">
            {fileError}
          </p>
        ) : null}
        {proofFile ? (
          <div className="flex items-center justify-between gap-3 rounded-[14px] bg-subtle px-4 py-3 text-xs dark:bg-darkSubtle">
            <span className="flex min-w-0 items-center gap-2">
              <IconCheck size={14} />
              <span className="truncate font-bold">{proofFile.name}</span>
            </span>
            <button
              type="button"
              onClick={() => {
                setFileError("");
                onRemoveProof();
              }}
              className="shrink-0 underline"
            >
              Hapus
            </button>
          </div>
        ) : null}
      </section>
    </div>
  );
}
