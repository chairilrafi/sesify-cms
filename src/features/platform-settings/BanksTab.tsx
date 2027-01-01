import * as React from "react";
import { apiErrorMessage } from "@/features/content/service";
import {
  type ManualBankAccount,
  type PlatformBankInput,
  uploadPlatformBankLogo,
} from "@/features/subscription/service";
import { Button } from "@/shared/Button";
import { Card } from "@/shared/Card";
import { FilterDropdown } from "@/shared/FilterDropdown";
import { DropArea, isAcceptedImage } from "@/shared/ImageDropzone";
import { Field, Input } from "@/shared/Input";
import { IconBuilding, IconEdit, IconPlus, IconTrash, IconUpload } from "@/shared/icons";
import { SidePanel } from "@/shared/SidePanel";
import { EmptyState } from "@/shared/States";
import { SwitchControl } from "./SwitchControl";
import { BANK_OPTIONS } from "./types";

const KNOWN_BANKS = new Set(BANK_OPTIONS.map((b) => b.value).filter((v) => v !== "Lainnya"));

function BankLogo({ name, logoUrl }: { name: string; logoUrl: string }) {
  if (logoUrl) {
    return (
      <img
        src={logoUrl}
        alt={`Logo ${name}`}
        className="h-9 w-12 shrink-0 rounded-[10px] border border-hairline bg-surface object-contain p-1 dark:border-darkHairline dark:bg-darkCard"
      />
    );
  }
  return (
    <span className="flex h-9 w-12 shrink-0 items-center justify-center rounded-[10px] border border-hairline bg-subtle text-[11px] font-bold text-inkSecondary dark:border-darkHairline dark:bg-darkSubtle dark:text-darkSecondary">
      <IconBuilding size={15} />
    </span>
  );
}

export function BanksTab({
  accounts,
  saving,
  togglingId,
  onSave,
  onRequestToggle,
  onRequestDelete,
}: {
  accounts: ManualBankAccount[];
  saving: boolean;
  togglingId: string | null;
  onSave: (draft: PlatformBankInput, editingId: string | null, onDone: () => void) => void;
  onRequestToggle: (account: ManualBankAccount) => void;
  onRequestDelete: (account: ManualBankAccount) => void;
}) {
  const [panelOpen, setPanelOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<ManualBankAccount | null>(null);

  function openCreate() {
    setEditing(null);
    setPanelOpen(true);
  }

  function openEdit(account: ManualBankAccount) {
    setEditing(account);
    setPanelOpen(true);
  }

  return (
    <div className="space-y-4">
      <Card className="overflow-hidden p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline px-6 py-4 dark:border-darkHairline">
          <div>
            <h2 className="text-[15px] font-bold text-inkPrimary dark:text-darkInk">
              Rekening Bank Tujuan
            </h2>
            <p className="text-[12.5px] text-inkSecondary dark:text-darkSecondary">
              Semua rekening aktif ditampilkan sebagai opsi transfer manual di Billing Portal owner.
            </p>
          </div>
          <Button size="sm" leadingIcon={<IconPlus size={14} />} onClick={openCreate}>
            Tambah Bank
          </Button>
        </div>

        {accounts.length === 0 ? (
          <EmptyState
            title="Belum ada rekening bank"
            hint="Tambahkan rekening BCA, BRI, Mandiri, atau bank lain untuk menerima transfer manual."
            action={
              <Button size="sm" leadingIcon={<IconPlus size={14} />} onClick={openCreate}>
                Tambah Bank
              </Button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead className="border-b border-hairline bg-subtle/60 text-[11px] font-semibold uppercase tracking-wider text-inkSecondary dark:border-darkHairline dark:bg-darkSubtle/60 dark:text-darkSecondary">
                <tr>
                  <th className="px-6 py-3">Bank</th>
                  <th className="px-4 py-3">Nomor Rekening</th>
                  <th className="px-4 py-3">Atas Nama</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-6 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline dark:divide-darkHairline">
                {accounts.map((acc) => (
                  <tr
                    key={acc.id}
                    className="transition-colors hover:bg-subtle/50 dark:hover:bg-darkSubtle/40"
                  >
                    <td className="px-6 py-3.5">
                      <div className="flex items-center gap-3">
                        <BankLogo name={acc.bank_name} logoUrl={acc.logo_url} />
                        <span className="font-semibold text-inkPrimary dark:text-darkInk">
                          {acc.bank_name}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-[12.5px] font-medium tabular-nums text-inkPrimary dark:text-darkInk">
                      {acc.account_number}
                    </td>
                    <td className="px-4 py-3.5 text-inkSecondary dark:text-darkSecondary">
                      {acc.account_name}
                    </td>
                    <td className="px-4 py-3.5">
                      <SwitchControl
                        checked={acc.is_active}
                        disabled={togglingId === acc.id}
                        ariaLabel={`Toggle status rekening ${acc.bank_name}`}
                        onToggle={() => onRequestToggle(acc)}
                      />
                    </td>
                    <td className="px-6 py-3.5">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          variant="ghost"
                          size="xs"
                          leadingIcon={<IconEdit size={13} />}
                          onClick={() => openEdit(acc)}
                        >
                          Edit
                        </Button>
                        <Button
                          variant="ghost"
                          size="xs"
                          leadingIcon={<IconTrash size={13} />}
                          onClick={() => onRequestDelete(acc)}
                          className="text-danger hover:bg-red-50 dark:hover:bg-red-950/30"
                        >
                          Hapus
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <BankSidePanel
        open={panelOpen}
        editing={editing}
        saving={saving}
        onClose={() => setPanelOpen(false)}
        onSubmit={(draft, id) => {
          onSave(draft, id, () => setPanelOpen(false));
        }}
      />
    </div>
  );
}

function BankSidePanel({
  open,
  editing,
  saving,
  onClose,
  onSubmit,
}: {
  open: boolean;
  editing: ManualBankAccount | null;
  saving: boolean;
  onClose: () => void;
  onSubmit: (draft: PlatformBankInput, editingId: string | null) => void;
}) {
  const [bankSelect, setBankSelect] = React.useState("BCA");
  const [customBankName, setCustomBankName] = React.useState("");
  const [accountNumber, setAccountNumber] = React.useState("");
  const [accountName, setAccountName] = React.useState("");
  const [logoUrl, setLogoUrl] = React.useState("");
  const [isActive, setIsActive] = React.useState(true);
  const [uploadingLogo, setUploadingLogo] = React.useState(false);
  const [errors, setErrors] = React.useState<{
    bank?: string;
    number?: string;
    name?: string;
    logo?: string;
  }>({});
  const replaceInputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (!open) return;
    if (editing) {
      if (KNOWN_BANKS.has(editing.bank_name)) {
        setBankSelect(editing.bank_name);
        setCustomBankName("");
      } else {
        setBankSelect("Lainnya");
        setCustomBankName(editing.bank_name);
      }
      setAccountNumber(editing.account_number);
      setAccountName(editing.account_name);
      setLogoUrl(editing.logo_url);
      setIsActive(editing.is_active);
    } else {
      setBankSelect("BCA");
      setCustomBankName("");
      setAccountNumber("");
      setAccountName("");
      setLogoUrl("");
      setIsActive(true);
    }
    setErrors({});
  }, [open, editing]);

  async function handleLogoFiles(files: File[]) {
    const file = files[0];
    if (!file) return;
    const bad = isAcceptedImage(file);
    if (bad) {
      setErrors((prev) => ({ ...prev, logo: bad }));
      return;
    }
    setErrors((prev) => ({ ...prev, logo: undefined }));
    setUploadingLogo(true);
    try {
      const url = await uploadPlatformBankLogo(file);
      if (!url) throw new Error("URL logo kosong.");
      setLogoUrl(url);
    } catch (err) {
      setErrors((prev) => ({
        ...prev,
        logo: apiErrorMessage(err, "Gagal mengunggah logo bank."),
      }));
    } finally {
      setUploadingLogo(false);
    }
  }

  function handleSave() {
    const resolvedBank = bankSelect === "Lainnya" ? customBankName.trim() : bankSelect;
    const nextErrors: typeof errors = {};
    if (!resolvedBank) nextErrors.bank = "Nama bank wajib diisi.";
    if (accountNumber.replace(/\D/g, "").length < 6) {
      nextErrors.number = "Nomor rekening minimal 6 digit angka.";
    }
    if (!accountName.trim()) nextErrors.name = "Nama pemilik rekening wajib diisi.";
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }
    onSubmit(
      {
        bank_name: resolvedBank,
        account_number: accountNumber.trim(),
        account_name: accountName.trim(),
        logo_url: logoUrl,
        is_active: isActive,
        sort_order: editing?.sort_order ?? 0,
      },
      editing?.id ?? null,
    );
  }

  return (
    <SidePanel
      open={open}
      onClose={onClose}
      title={editing ? `Edit Rekening ${editing.bank_name}` : "Tambah Rekening Bank"}
      description="Logo dan detail rekening tampil di halaman checkout manual owner."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving || uploadingLogo}>
            Batal
          </Button>
          <Button onClick={handleSave} disabled={saving || uploadingLogo}>
            {saving ? "Menyimpan…" : "Simpan Rekening"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Nama bank" error={errors.bank}>
          <FilterDropdown
            fullWidth
            hideEmptyOption
            value={bankSelect}
            placeholder="Pilih bank"
            onChange={(val) => {
              setBankSelect(val);
              if (errors.bank) setErrors((prev) => ({ ...prev, bank: undefined }));
            }}
            options={BANK_OPTIONS}
          />
        </Field>

        {bankSelect === "Lainnya" ? (
          <Field label="Nama bank lainnya" error={errors.bank}>
            <Input
              value={customBankName}
              placeholder="Mis. Bank Jago / SeaBank"
              onChange={(e) => {
                setCustomBankName(e.target.value);
                if (errors.bank) setErrors((prev) => ({ ...prev, bank: undefined }));
              }}
            />
          </Field>
        ) : null}

        <Field label="Nomor rekening" error={errors.number}>
          <Input
            value={accountNumber}
            placeholder="8690 2418 55"
            className="font-mono"
            onChange={(e) => {
              setAccountNumber(e.target.value);
              if (errors.number) setErrors((prev) => ({ ...prev, number: undefined }));
            }}
          />
        </Field>

        <Field label="Atas nama penerima" error={errors.name}>
          <Input
            value={accountName}
            placeholder="PT Sesify Teknologi"
            onChange={(e) => {
              setAccountName(e.target.value);
              if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
            }}
          />
        </Field>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-semibold text-inkPrimary dark:text-darkInk">
              Logo bank (opsional)
            </span>
            <span className="text-[11.5px] text-inkSecondary dark:text-darkSecondary">
              PNG · JPG · WebP
            </span>
          </div>

          {logoUrl ? (
            <div className="flex items-center gap-3 rounded-[14px] border border-hairline bg-subtle p-3 dark:border-darkHairline dark:bg-darkSubtle">
              <img
                src={logoUrl}
                alt="Pratinjau logo bank"
                className="h-12 w-16 shrink-0 rounded-[10px] border border-hairline bg-surface object-contain p-1 dark:border-darkHairline dark:bg-darkCard"
              />
              <div className="flex flex-wrap gap-2">
                <input
                  ref={replaceInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="sr-only"
                  disabled={uploadingLogo}
                  onChange={(e) => {
                    const files = Array.from(e.target.files ?? []);
                    if (files.length) void handleLogoFiles(files);
                    e.target.value = "";
                  }}
                />
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={uploadingLogo}
                  leadingIcon={<IconUpload size={12} />}
                  onClick={() => replaceInputRef.current?.click()}
                >
                  {uploadingLogo ? "Mengunggah…" : "Ganti"}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={uploadingLogo}
                  leadingIcon={<IconTrash size={12} />}
                  onClick={() => setLogoUrl("")}
                >
                  Hapus
                </Button>
              </div>
            </div>
          ) : (
            <DropArea
              compact
              disabled={uploadingLogo}
              hint={uploadingLogo ? "Mengunggah ke storage…" : "PNG · JPG · WebP, maks 5 MB"}
              onFiles={(files) => void handleLogoFiles(files)}
            />
          )}

          {errors.logo ? (
            <p role="alert" className="text-[12px] text-danger">
              {errors.logo}
            </p>
          ) : null}
        </div>

        <div className="flex items-center justify-between gap-3 rounded-[14px] border border-hairline bg-subtle px-4 py-3 dark:border-darkHairline dark:bg-darkSubtle">
          <div>
            <p className="text-[12.5px] font-semibold text-inkPrimary dark:text-darkInk">Aktif</p>
            <p className="text-[11.5px] text-inkSecondary dark:text-darkSecondary">
              Muncul sebagai opsi transfer manual di halaman owner.
            </p>
          </div>
          <SwitchControl
            checked={isActive}
            ariaLabel="Status aktif rekening bank"
            onToggle={() => setIsActive((v) => !v)}
          />
        </div>
      </div>
    </SidePanel>
  );
}
