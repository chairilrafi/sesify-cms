import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import { apiErrorMessage } from "@/features/content/service";
import { BanksTab } from "@/features/platform-settings/BanksTab";
import { PaymentTab } from "@/features/platform-settings/PaymentTab";
import { TrialTab } from "@/features/platform-settings/TrialTab";
import {
  createPlatformBank,
  deletePlatformBank,
  getPlatformSettings,
  listPlatformBanks,
  type ManualBankAccount,
  type PlatformBankInput,
  type PlatformSettings,
  updatePlatformBank,
  updatePlatformSettings,
} from "@/features/subscription/service";
import { ConfirmDialog } from "@/shared/Dialog";
import { PageHeader } from "@/shared/PageHeader";
import { ErrorState, LoadingState } from "@/shared/States";
import { Tabs } from "@/shared/Tabs";
import { useToast } from "@/shared/Toast";

type ConfirmState = {
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  onConfirm: () => void;
};

function toSettingsPayload(data: PlatformSettings) {
  return {
    gateway_enabled_manual: data.gateway_enabled_manual,
    gateway_maintenance_note: data.gateway_maintenance_note,
    manual_enabled: data.manual_enabled,
    trial_enabled: data.trial_enabled,
    trial_duration_days: data.trial_duration_days,
    trial_max_quota: data.trial_max_quota,
    trial_plan_code: data.trial_plan_code,
    bank_name: data.bank_name,
    bank_account_no: data.bank_account_no,
    bank_account_name: data.bank_account_name,
    qris_image_url: data.qris_image_url,
    payment_note: data.payment_note,
    manual_order_expiry_minutes: data.manual_order_expiry_minutes,
  };
}

export default function ConsolePlatformSettingsPage() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [tab, setTab] = React.useState("payment");
  const [confirm, setConfirm] = React.useState<ConfirmState | null>(null);
  const [togglingBankId, setTogglingBankId] = React.useState<string | null>(null);

  const settingsQuery = useQuery({
    queryKey: ["platform-settings"],
    queryFn: getPlatformSettings,
  });
  const banksQuery = useQuery({
    queryKey: ["platform-banks"],
    queryFn: listPlatformBanks,
  });

  const saveSettings = useMutation({
    mutationFn: ({ next }: { next: PlatformSettings; message: string }) =>
      updatePlatformSettings(toSettingsPayload(next)),
    onSuccess: (updated, vars) => {
      qc.setQueryData(["platform-settings"], updated);
      void qc.invalidateQueries({ queryKey: ["tenant-billing"] });
      toast({ title: "Tersimpan", description: vars.message, tone: "ok" });
    },
    onError: (err) => {
      toast({
        title: "Gagal menyimpan",
        description: apiErrorMessage(err, "Periksa kembali nilai yang diubah."),
        tone: "danger",
      });
    },
  });

  const saveBank = useMutation({
    mutationFn: async ({
      draft,
      editingId,
    }: {
      draft: PlatformBankInput;
      editingId: string | null;
      onDone?: () => void;
      message: string;
    }) => (editingId ? updatePlatformBank(editingId, draft) : createPlatformBank(draft)),
    onSuccess: (_, vars) => {
      void qc.invalidateQueries({ queryKey: ["platform-banks"] });
      void qc.invalidateQueries({ queryKey: ["tenant-billing"] });
      toast({ title: "Tersimpan", description: vars.message, tone: "ok" });
      vars.onDone?.();
    },
    onError: (err) => {
      toast({
        title: "Gagal menyimpan rekening",
        description: apiErrorMessage(err, "Coba lagi."),
        tone: "danger",
      });
    },
    onSettled: () => setTogglingBankId(null),
  });

  const removeBank = useMutation({
    mutationFn: (account: ManualBankAccount) => deletePlatformBank(account.id),
    onSuccess: (_, account) => {
      void qc.invalidateQueries({ queryKey: ["platform-banks"] });
      void qc.invalidateQueries({ queryKey: ["tenant-billing"] });
      toast({ title: "Rekening dihapus", description: account.bank_name, tone: "ok" });
    },
    onError: (err) => {
      toast({
        title: "Gagal menghapus rekening",
        description: apiErrorMessage(err, "Coba lagi."),
        tone: "danger",
      });
    },
  });

  if (settingsQuery.isLoading || banksQuery.isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Billing & Trial"
          description="Atur metode pembayaran, daftar rekening bank, dan program trial gratis."
        />
        <LoadingState rows={4} />
      </div>
    );
  }

  if (settingsQuery.isError || banksQuery.isError || !settingsQuery.data) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Billing & Trial"
          description="Atur metode pembayaran, daftar rekening bank, dan program trial gratis."
        />
        <ErrorState
          error={settingsQuery.error ?? banksQuery.error}
          title="Gagal memuat pengaturan billing"
          hint={apiErrorMessage(
            settingsQuery.error ?? banksQuery.error,
            "Coba muat ulang halaman.",
          )}
          onRetry={() => {
            void settingsQuery.refetch();
            void banksQuery.refetch();
          }}
        />
      </div>
    );
  }

  const settings = settingsQuery.data;
  const banks = banksQuery.data ?? [];
  const activeBankCount = banks.filter((b) => b.is_active).length;

  function patchSettings(patch: Partial<PlatformSettings>, message: string) {
    saveSettings.mutate({ next: { ...settings, ...patch }, message });
  }

  function handleToggleGateway() {
    if (!settings.gateway_enabled_manual) {
      patchSettings({ gateway_enabled_manual: true }, "Pembayaran Otomatis diaktifkan");
      return;
    }
    const manualReady = settings.manual_enabled && activeBankCount > 0;
    setConfirm({
      title: "Matikan Pembayaran Otomatis?",
      description: manualReady
        ? "Owner sementara hanya bisa membayar lewat Transfer Manual sampai opsi ini diaktifkan lagi."
        : "Transfer Manual juga belum siap. Jika dilanjutkan, owner tidak bisa melakukan checkout sama sekali.",
      confirmLabel: "Matikan",
      destructive: true,
      onConfirm: () => {
        patchSettings({ gateway_enabled_manual: false }, "Pembayaran Otomatis dinonaktifkan");
        setConfirm(null);
      },
    });
  }

  function handleToggleManual() {
    if (!settings.manual_enabled) {
      patchSettings({ manual_enabled: true }, "Transfer Manual diaktifkan");
      return;
    }
    setConfirm({
      title: "Matikan Transfer Manual?",
      description: settings.gateway_enabled_manual
        ? "Owner hanya bisa membayar lewat Pembayaran Otomatis sampai opsi ini diaktifkan lagi."
        : "Pembayaran Otomatis juga nonaktif. Jika dilanjutkan, owner tidak bisa melakukan checkout sama sekali.",
      confirmLabel: "Matikan",
      destructive: true,
      onConfirm: () => {
        patchSettings({ manual_enabled: false }, "Transfer Manual dinonaktifkan");
        setConfirm(null);
      },
    });
  }

  function handleToggleBank(account: ManualBankAccount) {
    const runToggle = (nextActive: boolean) => {
      setTogglingBankId(account.id);
      saveBank.mutate({
        editingId: account.id,
        draft: {
          bank_name: account.bank_name,
          account_number: account.account_number,
          account_name: account.account_name,
          logo_url: account.logo_url,
          is_active: nextActive,
          sort_order: account.sort_order,
        },
        message: `${account.bank_name} ${nextActive ? "diaktifkan" : "dinonaktifkan"}`,
      });
    };

    if (!account.is_active) {
      runToggle(true);
      return;
    }
    if (activeBankCount === 1 && settings.manual_enabled) {
      setConfirm({
        title: `Nonaktifkan ${account.bank_name}?`,
        description:
          "Ini satu-satunya rekening aktif. Transfer Manual di Billing Portal owner akan otomatis tidak tersedia.",
        confirmLabel: "Nonaktifkan",
        destructive: true,
        onConfirm: () => {
          runToggle(false);
          setConfirm(null);
        },
      });
      return;
    }
    runToggle(false);
  }

  function handleDeleteBank(account: ManualBankAccount) {
    setConfirm({
      title: `Hapus rekening ${account.bank_name}?`,
      description: `Rekening ${account.account_number} a.n. ${account.account_name} akan dihapus dari daftar transfer manual.`,
      confirmLabel: "Hapus",
      destructive: true,
      onConfirm: () => {
        removeBank.mutate(account);
        setConfirm(null);
      },
    });
  }

  function handleToggleTrial() {
    if (!settings.trial_enabled) {
      patchSettings({ trial_enabled: true }, "Program Trial Gratis diaktifkan");
      return;
    }
    setConfirm({
      title: "Nonaktifkan Program Trial?",
      description:
        "Pendaftar baru tidak lagi melihat opsi trial gratis dan langsung diarahkan memilih paket berbayar.",
      confirmLabel: "Nonaktifkan",
      destructive: true,
      onConfirm: () => {
        patchSettings({ trial_enabled: false }, "Program Trial Gratis dinonaktifkan");
        setConfirm(null);
      },
    });
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Billing & Trial"
        description="Atur metode pembayaran, daftar rekening bank, dan program trial gratis. Semua perubahan tersimpan otomatis."
      />

      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          {
            value: "payment",
            label: "Pembayaran",
            content: (
              <PaymentTab
                settings={settings}
                activeBankCount={activeBankCount}
                busy={saveSettings.isPending}
                onRequestToggleGateway={handleToggleGateway}
                onRequestToggleManual={handleToggleManual}
                onPatch={patchSettings}
                onOpenBanksTab={() => setTab("bank")}
              />
            ),
          },
          {
            value: "bank",
            label: (
              <span className="inline-flex items-center gap-1.5">
                Bank
                <span className="rounded-full bg-subtle px-1.5 py-0.5 text-[10.5px] font-bold tabular-nums text-inkSecondary dark:bg-darkSubtle dark:text-darkSecondary">
                  {banks.length}
                </span>
              </span>
            ),
            content: (
              <BanksTab
                accounts={banks}
                saving={saveBank.isPending && togglingBankId === null}
                togglingId={togglingBankId}
                onSave={(draft, editingId, onDone) => {
                  saveBank.mutate({
                    draft,
                    editingId,
                    onDone,
                    message: editingId
                      ? `${draft.bank_name} diperbarui`
                      : `${draft.bank_name} ditambahkan`,
                  });
                }}
                onRequestToggle={handleToggleBank}
                onRequestDelete={handleDeleteBank}
              />
            ),
          },
          {
            value: "trial",
            label: "Trial",
            content: (
              <TrialTab
                settings={settings}
                busy={saveSettings.isPending}
                onRequestToggle={handleToggleTrial}
                onPatch={patchSettings}
              />
            ),
          },
        ]}
      />

      <ConfirmDialog
        open={confirm !== null}
        title={confirm?.title ?? ""}
        description={confirm?.description}
        confirmLabel={confirm?.confirmLabel}
        destructive={confirm?.destructive}
        onClose={() => setConfirm(null)}
        onConfirm={() => confirm?.onConfirm()}
      />
    </div>
  );
}
