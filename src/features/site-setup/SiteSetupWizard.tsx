import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import * as React from "react";
import { uploadTenantImage } from "@/features/content/service";
import { Button } from "@/shared/Button";
import { Card } from "@/shared/Card";
import { Input } from "@/shared/Input";
import { IconArrowLeft, IconCheck, IconChevronRight, IconClose } from "@/shared/icons";
import { SegmentedControl } from "@/shared/SegmentedControl";
import { StateArtwork } from "@/shared/StateArtwork";
import { useToast } from "@/shared/Toast";
import { DeferredPhotosStep } from "./DeferredPhotosStep";
import { LocationMapPicker } from "./LocationMapPicker";
import { ResourcesStep } from "./ResourcesStep";
import { ReviewStep } from "./ReviewStep";
import { ScheduleStep } from "./ScheduleStep";
import { createSiteSetup, getSiteSetup, type SiteSetupResult } from "./service";
import {
  buildSetupPayload,
  createInitialDraft,
  makeId,
  slugify,
  validateStep,
  WIZARD_STEPS,
  type WizardStepId,
} from "./types";

type Phase = "wizard" | "submitting" | "uncertain" | "done";

export function SiteSetupWizard() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { toast } = useToast();

  const [draft, setDraft] = React.useState(createInitialDraft);
  const [slugTouched, setSlugTouched] = React.useState(false);
  const [stepIdx, setStepIdx] = React.useState(0);
  const [uploading] = React.useState(false);
  const [stepError, setStepError] = React.useState<string | null>(null);
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [distanceWarning, setDistanceWarning] = React.useState<string | null>(null);
  const [phase, setPhase] = React.useState<Phase>("wizard");
  const [submittingNote, setSubmittingNote] = React.useState<string>("");
  const [checkingStatus, setCheckingStatus] = React.useState(false);
  const [result, setResult] = React.useState<SiteSetupResult | null>(null);
  const [idempotencyKey] = React.useState(() => makeId("site-setup"));

  const currentStep = WIZARD_STEPS[stepIdx];

  function patchDraft(patch: Partial<typeof draft>) {
    setDraft((prev) => ({ ...prev, ...patch }));
    setStepError(null);
  }

  function handleNameChange(name: string) {
    setDraft((prev) => ({
      ...prev,
      name,
      slug: slugTouched ? prev.slug : slugify(name),
    }));
    setStepError(null);
  }

  function goNext() {
    const err = validateStep(currentStep.id, draft, uploading);
    if (err) {
      setStepError(err);
      return;
    }
    setStepError(null);
    setStepIdx((i) => Math.min(i + 1, WIZARD_STEPS.length - 1));
  }

  function goBack() {
    setStepError(null);
    setStepIdx((i) => Math.max(i - 1, 0));
  }

  function jumpTo(idx: number) {
    if (idx <= stepIdx) {
      setStepError(null);
      setStepIdx(idx);
    }
  }

  function handleSuccess(data: SiteSetupResult) {
    setResult(data);
    setPhase("done");
    void qc.invalidateQueries({ queryKey: ["sites"] });
    toast({ title: "Cabang berhasil dibuat", tone: "ok" });
  }

  async function handleSubmit() {
    for (let i = 0; i < WIZARD_STEPS.length - 1; i++) {
      const err = validateStep(WIZARD_STEPS[i].id, draft, uploading);
      if (err) {
        setStepIdx(i);
        setStepError(err);
        return;
      }
    }
    setSubmitError(null);
    setPhase("submitting");

    const updatedPhotos = [...draft.photos];
    const folder = `sites/${draft.slug.trim() || "baru"}`;
    const needUpload = updatedPhotos.filter((p) => p.file && !p.uploadedUrl).length;
    let uploadedCount = 0;

    try {
      for (let i = 0; i < updatedPhotos.length; i++) {
        const photo = updatedPhotos[i];
        if (!photo.file || photo.uploadedUrl) continue;
        uploadedCount++;
        setSubmittingNote(`Mengunggah foto ${uploadedCount} dari ${needUpload}…`);
        const uploaded = await uploadTenantImage(photo.file, folder);
        updatedPhotos[i] = { ...photo, uploadedUrl: uploaded.url };
      }
      setDraft((prev) => ({ ...prev, photos: updatedPhotos }));

      const resolvedPhotos = updatedPhotos
        .filter((p): p is typeof p & { uploadedUrl: string } => Boolean(p.uploadedUrl?.trim()))
        .map((p) => ({ src: p.uploadedUrl.trim(), alt: p.alt.trim() }));

      setSubmittingNote(
        `Menyimpan cabang, ${draft.resources.length} resource, dan jadwal ${draft.scheduleMonths * 30} hari dalam satu transaksi aman.`,
      );
      const res = await createSiteSetup(buildSetupPayload(draft, resolvedPhotos), idempotencyKey);
      handleSuccess(res);
    } catch (err) {
      setDraft((prev) => ({ ...prev, photos: updatedPhotos }));
      const ax = err as {
        response?: { status?: number; data?: { message?: string } };
        code?: string;
      };
      const status = ax.response?.status;
      const msg = ax.response?.data?.message;

      if (needUpload > 0 && uploadedCount > 0 && !ax.response) {
        setSubmitError(msg ?? "Gagal mengunggah foto. Periksa koneksi lalu coba lagi.");
        setPhase("wizard");
        return;
      }

      if (!ax.response || status === 502 || status === 503 || status === 504) {
        setSubmitError(
          msg ??
            "Koneksi terputus saat menyiapkan cabang. Periksa status agar tidak membuat cabang ganda.",
        );
        setPhase("uncertain");
        return;
      }

      if (status === 409 && msg && /Pin berjarak|konfirmasi lokasi/i.test(msg)) {
        setDistanceWarning(msg);
      }
      setSubmitError(msg ?? "Gagal menyiapkan cabang. Periksa kembali data Anda.");
      setPhase("wizard");
    }
  }

  async function handleCheckStatus() {
    setCheckingStatus(true);
    try {
      const existing = await getSiteSetup(idempotencyKey);
      handleSuccess(existing);
    } catch (err) {
      const status = (err as { response?: { status?: number } }).response?.status;
      if (status === 404) {
        setSubmitError("Cabang belum tersimpan di server. Anda aman mencoba mengirim ulang.");
        setPhase("wizard");
      } else {
        setSubmitError("Status belum dapat dipastikan. Coba periksa lagi sebentar lagi.");
      }
    } finally {
      setCheckingStatus(false);
    }
  }

  const headerTitle =
    phase === "done"
      ? "Cabang siap digunakan"
      : phase === "submitting"
        ? "Menyiapkan cabang…"
        : phase === "uncertain"
          ? "Memastikan status cabang"
          : "Cabang baru";

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-canvas dark:bg-darkCanvas">
      <header className="flex h-16 shrink-0 items-center justify-between border-b border-hairline bg-surface/90 px-4 backdrop-blur sm:px-6 dark:border-darkHairline dark:bg-darkCard/90">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            disabled={phase === "submitting" || uploading}
            onClick={() => void navigate({ to: "/sites" })}
            aria-label="Kembali ke daftar cabang"
          >
            <IconClose size={16} />
            <span className="hidden sm:inline">Tutup</span>
          </Button>
          <div className="h-5 w-px bg-hairline dark:bg-darkHairline" />
          <div>
            <h1 className="text-[15px] font-bold text-inkPrimary dark:text-darkInk">
              {headerTitle}
            </h1>
            {phase === "wizard" ? (
              <p className="text-[11px] text-inkSecondary dark:text-darkSecondary">
                Langkah {stepIdx + 1} dari {WIZARD_STEPS.length} — {currentStep.label}
              </p>
            ) : null}
          </div>
        </div>
        {phase === "wizard" ? (
          <ol className="hidden items-center gap-1.5 md:flex" aria-label="Tahapan setup">
            {WIZARD_STEPS.map((step, i) => {
              const done = i < stepIdx;
              const active = i === stepIdx;
              return (
                <li key={step.id}>
                  <button
                    type="button"
                    disabled={i > stepIdx}
                    onClick={() => jumpTo(i)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-semibold transition ${
                      active
                        ? "bg-inkPrimary text-white dark:bg-limeAccent dark:text-inkPrimary"
                        : done
                          ? "bg-subtle text-inkPrimary hover:opacity-80 dark:bg-darkSubtle dark:text-darkInk"
                          : "text-inkMuted"
                    }`}
                  >
                    {done ? <IconCheck size={12} /> : <span>{i + 1}</span>}
                    {step.label}
                  </button>
                </li>
              );
            })}
          </ol>
        ) : null}
      </header>

      <main className="flex-1 overflow-y-auto px-4 py-6 sm:px-6 lg:px-10">
        <div className="mx-auto max-w-4xl">
          {phase === "submitting" ? (
            <div className="animate-page flex min-h-[55vh] flex-col items-center justify-center text-center">
              <div className="animate-float-slow">
                <StateArtwork kind="setup" />
              </div>
              <h2 className="mt-4 text-[20px] font-bold text-inkPrimary dark:text-darkInk">
                Menyiapkan {draft.name}
              </h2>
              <p className="mt-1.5 max-w-md text-[13px] text-inkSecondary dark:text-darkSecondary">
                {submittingNote ||
                  `Menyimpan cabang, ${draft.resources.length} resource, dan jadwal ${draft.scheduleMonths * 30} hari dalam satu transaksi aman.`}
              </p>
            </div>
          ) : phase === "uncertain" ? (
            <div className="animate-page flex min-h-[55vh] flex-col items-center justify-center text-center">
              <StateArtwork kind="offline" />
              <h2 className="mt-4 text-[20px] font-bold text-inkPrimary dark:text-darkInk">
                Hasil belum dapat dipastikan
              </h2>
              <p className="mt-1.5 max-w-md text-[13px] text-inkSecondary dark:text-darkSecondary">
                {submitError}
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                <Button
                  loading={checkingStatus}
                  loadingLabel="Memeriksa…"
                  onClick={() => void handleCheckStatus()}
                >
                  Periksa status setup
                </Button>
                <Button variant="ghost" onClick={() => setPhase("wizard")}>
                  Kembali ke ringkasan
                </Button>
              </div>
            </div>
          ) : phase === "done" && result ? (
            <div className="animate-pop flex min-h-[55vh] flex-col items-center justify-center text-center">
              <StateArtwork kind="success" />
              <h2 className="mt-4 text-[22px] font-bold text-inkPrimary dark:text-darkInk">
                {result.site.name} berhasil dibuat
              </h2>
              <p className="mt-1.5 max-w-md text-[13px] text-inkSecondary dark:text-darkSecondary">
                {result.resources_count} resource dan {result.slots_created} slot untuk{" "}
                {result.schedule_days} hari siap dipesan.
              </p>
              {result.location_check?.message ? (
                <p className="mt-2 rounded-full border border-hairline bg-surface px-3 py-1 text-[12px] text-inkSecondary dark:border-darkHairline dark:bg-darkCard dark:text-darkSecondary">
                  {result.location_check.message}
                </p>
              ) : null}
              <div className="mt-6 flex flex-wrap justify-center gap-2">
                <Button
                  onClick={() =>
                    void navigate({ to: "/sites/$id", params: { id: result.site_id } })
                  }
                >
                  Buka detail cabang
                  <IconChevronRight size={15} />
                </Button>
                <Button variant="secondary" onClick={() => void navigate({ to: "/sites" })}>
                  Daftar cabang
                </Button>
              </div>
            </div>
          ) : (
            <div key={currentStep.id} className="animate-tab space-y-5">
              <div>
                <h2 className="text-[22px] font-bold text-inkPrimary dark:text-darkInk">
                  {currentStep.label}
                </h2>
                <p className="mt-1 text-[13px] text-inkSecondary dark:text-darkSecondary">
                  {currentStep.hint}
                </p>
              </div>

              {stepError ? (
                <p
                  role="alert"
                  className="animate-shake rounded-2xl border border-danger/30 bg-danger/10 px-4 py-2.5 text-[13px] font-medium text-danger"
                >
                  {stepError}
                </p>
              ) : null}

              {renderStep(currentStep.id)}
            </div>
          )}
        </div>
      </main>

      {phase === "wizard" ? (
        <footer className="flex h-16 shrink-0 items-center justify-between border-t border-hairline bg-surface px-4 sm:px-6 dark:border-darkHairline dark:bg-darkCard">
          <Button variant="ghost" disabled={stepIdx === 0 || uploading} onClick={goBack}>
            <IconArrowLeft size={15} />
            Kembali
          </Button>
          {stepIdx < WIZARD_STEPS.length - 1 ? (
            <Button disabled={uploading} onClick={goNext}>
              Lanjut
              <IconChevronRight size={15} />
            </Button>
          ) : (
            <Button disabled={uploading} onClick={() => void handleSubmit()}>
              <IconCheck size={15} />
              Buat cabang sekarang
            </Button>
          )}
        </footer>
      ) : null}
    </div>
  );

  function renderStep(step: WizardStepId) {
    if (step === "identity") {
      return (
        <Card className="space-y-4">
          <div className="space-y-1">
            <label
              htmlFor="site-setup-name"
              className="block text-[12px] font-medium text-inkSecondary dark:text-darkSecondary"
            >
              Nama cabang *
            </label>
            <Input
              id="site-setup-name"
              value={draft.name}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="Contoh: Arena Padel Kemang"
              autoFocus
            />
          </div>
          <div className="space-y-1">
            <label
              htmlFor="site-setup-slug"
              className="block text-[12px] font-medium text-inkSecondary dark:text-darkSecondary"
            >
              Slug URL *
            </label>
            <Input
              id="site-setup-slug"
              value={draft.slug}
              onChange={(e) => {
                setSlugTouched(true);
                patchDraft({ slug: slugify(e.target.value) });
              }}
              placeholder="arena-padel-kemang"
              className="font-mono"
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1">
              <label
                htmlFor="site-setup-badge"
                className="block text-[12px] font-medium text-inkSecondary dark:text-darkSecondary"
              >
                Label singkat (opsional)
              </label>
              <Input
                id="site-setup-badge"
                value={draft.badge}
                onChange={(e) => patchDraft({ badge: e.target.value })}
                placeholder="Contoh: Cabang Utama"
              />
            </div>
            <div className="space-y-1">
              <span className="block text-[12px] font-medium text-inkSecondary dark:text-darkSecondary">
                Status
              </span>
              <SegmentedControl
                ariaLabel="Status cabang"
                value={draft.status}
                onChange={(v) => patchDraft({ status: v as "active" | "disabled" })}
                options={[
                  { value: "active", label: "Aktif" },
                  { value: "disabled", label: "Nonaktif" },
                ]}
              />
            </div>
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-[13px] text-inkPrimary dark:text-darkInk">
            <input
              type="checkbox"
              checked={draft.is_primary}
              onChange={(e) => patchDraft({ is_primary: e.target.checked })}
            />
            Jadikan cabang utama
          </label>
        </Card>
      );
    }

    if (step === "photos") {
      return (
        <DeferredPhotosStep photos={draft.photos} onChange={(photos) => patchDraft({ photos })} />
      );
    }

    if (step === "location") {
      return (
        <Card className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1 sm:col-span-2">
              <label
                htmlFor="site-setup-address"
                className="block text-[12px] font-medium text-inkSecondary dark:text-darkSecondary"
              >
                Alamat lengkap
              </label>
              <Input
                id="site-setup-address"
                value={draft.address}
                onChange={(e) => patchDraft({ address: e.target.value })}
                placeholder="Jl. Kemang Raya No. 12"
              />
            </div>
            <div className="space-y-1">
              <label
                htmlFor="site-setup-city"
                className="block text-[12px] font-medium text-inkSecondary dark:text-darkSecondary"
              >
                Kota
              </label>
              <Input
                id="site-setup-city"
                value={draft.city}
                onChange={(e) => patchDraft({ city: e.target.value })}
                placeholder="Jakarta Selatan"
              />
            </div>
            <div className="space-y-1">
              <label
                htmlFor="site-setup-phone"
                className="block text-[12px] font-medium text-inkSecondary dark:text-darkSecondary"
              >
                Telepon
              </label>
              <Input
                id="site-setup-phone"
                value={draft.phone}
                onChange={(e) => patchDraft({ phone: e.target.value })}
                placeholder="0812-xxxx-xxxx"
              />
            </div>
          </div>
          <LocationMapPicker
            lat={draft.lat}
            lng={draft.lng}
            address={draft.address}
            city={draft.city}
            onCoordsChange={(lat, lng) => {
              patchDraft({ lat, lng, confirmLocationOverride: false });
              setDistanceWarning(null);
            }}
            onAddressPick={(display) => {
              if (!draft.address.trim()) patchDraft({ address: display });
            }}
          />
        </Card>
      );
    }

    if (step === "resources") {
      return (
        <ResourcesStep
          resources={draft.resources}
          onChange={(resources) => patchDraft({ resources })}
        />
      );
    }

    if (step === "schedule") {
      return (
        <ScheduleStep
          openingHours={draft.openingHours}
          months={draft.scheduleMonths}
          startDate={draft.startDate}
          timezone={draft.timezone}
          onOpeningHoursChange={(openingHours) => patchDraft({ openingHours })}
          onMonthsChange={(scheduleMonths) => patchDraft({ scheduleMonths })}
          onStartDateChange={(startDate) => patchDraft({ startDate })}
          onTimezoneChange={(timezone) => patchDraft({ timezone })}
        />
      );
    }

    return (
      <ReviewStep
        draft={draft}
        distanceWarning={distanceWarning}
        submitError={submitError}
        onOverrideChange={(confirmLocationOverride) => patchDraft({ confirmLocationOverride })}
      />
    );
  }
}
