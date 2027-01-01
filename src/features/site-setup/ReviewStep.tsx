import { Badge } from "@/shared/Badge";
import { Banner } from "@/shared/Banner";
import { Card } from "@/shared/Card";
import { countOpenDays, WEEK_DAYS, type WeekHours } from "@/shared/opening-hours";
import { parseCoordPair, RESOURCE_TYPE_OPTIONS, type SiteSetupDraft } from "./types";

function formatIDR(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

/** Kelompokkan hari berurutan dengan jam sama agar ringkasan rapi & cepat dibaca. */
function groupOpeningHours(week: WeekHours): { days: string; hours: string; closed: boolean }[] {
  const groups: { start: string; end: string; hours: string; closed: boolean }[] = [];
  for (const d of WEEK_DAYS) {
    const v = week[d.key];
    const closed = !v || v.closed || !v.open || !v.close;
    const hours = closed ? "Tutup" : `${v.open}–${v.close}`;
    const last = groups[groups.length - 1];
    if (last && last.hours === hours) {
      last.end = d.label;
    } else {
      groups.push({ start: d.label, end: d.label, hours, closed });
    }
  }
  return groups.map((g) => ({
    days: g.start === g.end ? g.start : `${g.start} – ${g.end}`,
    hours: g.hours,
    closed: g.closed,
  }));
}

export function ReviewStep({
  draft,
  distanceWarning,
  onOverrideChange,
  submitError,
}: {
  draft: SiteSetupDraft;
  distanceWarning: string | null;
  onOverrideChange: (checked: boolean) => void;
  submitError: string | null;
}) {
  const coords = parseCoordPair(draft.lat, draft.lng);
  const typeLabel = (t: string) => RESOURCE_TYPE_OPTIONS.find((o) => o.value === t)?.label ?? t;
  const hourGroups = groupOpeningHours(draft.openingHours);
  const pendingUploads = draft.photos.filter((p) => p.file && !p.uploadedUrl).length;

  return (
    <div className="space-y-4">
      {submitError ? (
        <Banner tone="danger" title="Belum bisa membuat cabang">
          {submitError}
        </Banner>
      ) : null}

      {distanceWarning ? (
        <Card className="border-amber-300 bg-amber-50/70 dark:border-amber-500/40 dark:bg-amber-950/20">
          <p className="text-[13px] font-semibold text-inkPrimary dark:text-darkInk">
            Verifikasi jarak lokasi perlu konfirmasi
          </p>
          <p className="mt-1 text-[12px] text-inkSecondary dark:text-darkSecondary">
            {distanceWarning}
          </p>
          <label className="mt-3 flex cursor-pointer items-start gap-2 text-[12px] text-inkPrimary dark:text-darkInk">
            <input
              type="checkbox"
              checked={draft.confirmLocationOverride}
              onChange={(e) => onOverrideChange(e.target.checked)}
              className="mt-0.5"
            />
            <span>Saya sudah memastikan posisi pin di peta sesuai lokasi cabang sebenarnya.</span>
          </label>
        </Card>
      ) : null}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="space-y-2">
          <Card.Header title="Identitas & lokasi" />
          <dl className="divide-y divide-hairline text-[13px] dark:divide-darkHairline">
            <Row label="Nama" value={draft.name} />
            <Row label="Slug" value={`/${draft.slug}`} mono />
            <Row
              label="Status"
              value={
                <Badge tone={draft.status === "active" ? "ok" : "neutral"}>
                  {draft.status === "active" ? "Aktif" : "Nonaktif"}
                </Badge>
              }
            />
            <Row
              label="Foto"
              value={
                draft.photos.length === 0
                  ? "Tidak ada"
                  : pendingUploads > 0
                    ? `${draft.photos.length} foto (diunggah saat simpan)`
                    : `${draft.photos.length} foto`
              }
            />
            <Row
              label="Alamat"
              value={[draft.address, draft.city].filter(Boolean).join(", ") || "—"}
            />
            <Row label="Telepon" value={draft.phone || "—"} />
            <Row
              label="Koordinat"
              value={
                coords.empty
                  ? "Belum disetel"
                  : `${coords.lat?.toFixed(6)}, ${coords.lng?.toFixed(6)}`
              }
              mono
            />
          </dl>
        </Card>

        <Card className="space-y-3">
          <Card.Header title="Resource & jadwal" />
          <div className="space-y-2">
            {draft.resources.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between gap-2 rounded-2xl border border-hairline px-3 py-2 text-[12px] dark:border-darkHairline"
              >
                <div>
                  <p className="font-semibold text-inkPrimary dark:text-darkInk">{r.name}</p>
                  <p className="text-inkSecondary dark:text-darkSecondary">
                    {typeLabel(r.type)} · {r.capacity} orang · {r.duration_min} mnt
                  </p>
                </div>
                <span className="font-semibold text-inkPrimary dark:text-darkInk">
                  {formatIDR(r.price)}
                </span>
              </div>
            ))}
          </div>
          <div className="space-y-2 border-t border-hairline pt-3 text-[12px] dark:border-darkHairline">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-inkPrimary dark:text-darkInk">
                {countOpenDays(draft.openingHours)} hari buka · {draft.scheduleMonths} bulan (
                {draft.scheduleMonths * 30} hari)
              </span>
              <span className="text-inkSecondary dark:text-darkSecondary">
                Mulai {draft.startDate} · {draft.timezone}
              </span>
            </div>
            <div className="overflow-hidden rounded-2xl border border-hairline dark:border-darkHairline">
              {hourGroups.map((g) => (
                <div
                  key={`${g.days}-${g.hours}`}
                  className="flex items-center justify-between border-b border-hairline px-3 py-2 last:border-b-0 dark:border-darkHairline"
                >
                  <span className="font-medium text-inkPrimary dark:text-darkInk">{g.days}</span>
                  <span
                    className={
                      g.closed
                        ? "text-inkMuted"
                        : "font-mono text-[12px] text-inkSecondary dark:text-darkSecondary"
                    }
                  >
                    {g.hours}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}

function Row({ label, value, mono }: { label: string; value: React.ReactNode; mono?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2">
      <dt className="text-inkSecondary dark:text-darkSecondary">{label}</dt>
      <dd
        className={`text-right font-medium text-inkPrimary dark:text-darkInk ${mono ? "font-mono text-[12px]" : ""}`}
      >
        {value}
      </dd>
    </div>
  );
}
