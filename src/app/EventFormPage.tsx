import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useParams } from "@tanstack/react-router";
import * as React from "react";
import { apiErrorMessage } from "@/features/content/service";
import { fetchSites } from "@/features/site/service";
import { api } from "@/lib/api";
import { formatIDR } from "@/lib/format";
import { Badge } from "@/shared/Badge";
import { Button } from "@/shared/Button";
import { Card } from "@/shared/Card";
import { ConfirmDialog } from "@/shared/Dialog";
import { FilterDropdown, type FilterDropdownOption } from "@/shared/FilterDropdown";
import { ImageField } from "@/shared/ImageDropzone";
import { Field, Input } from "@/shared/Input";
import { IconCheck, IconScan } from "@/shared/icons";
import { MarkdownEditor } from "@/shared/MarkdownEditor";
import { PageHeader } from "@/shared/PageHeader";
import { SegmentedControl } from "@/shared/SegmentedControl";
import { EmptyState, ErrorState, LoadingState } from "@/shared/States";
import { useToast } from "@/shared/Toast";
import { type EventRecord, eventStatusBadge } from "./EventsPage";

interface EventRegistration {
  id: string;
  name: string;
  email: string;
  phone: string;
  qty: number;
  total_amount: number;
  payment_status: "free" | "pending" | "paid" | "cancelled";
  checkin_code: string;
  checked_in_at?: string | null;
}

const CATEGORY_OPTIONS: FilterDropdownOption[] = [
  { value: "workshop", label: "Workshop" },
  { value: "tournament", label: "Turnamen" },
  { value: "clinic", label: "Clinic" },
  { value: "community", label: "Komunitas" },
  { value: "other", label: "Lainnya" },
];

const PAY_BADGE: Record<string, { label: string; tone: "ok" | "warn" | "neutral" | "danger" }> = {
  free: { label: "Gratis", tone: "ok" },
  paid: { label: "Lunas", tone: "ok" },
  pending: { label: "Pending", tone: "warn" },
  cancelled: { label: "Batal", tone: "danger" },
};

function toLocalDatetimeInput(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function EventFormPage() {
  const { id } = useParams({ strict: false }) as { id?: string };
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { toast } = useToast();

  const [title, setTitle] = React.useState("");
  const [slug, setSlug] = React.useState("");
  const [category, setCategory] = React.useState("workshop");
  const [siteId, setSiteId] = React.useState("");
  const [locationLabel, setLocationLabel] = React.useState("");
  const [coverUrl, setCoverUrl] = React.useState("");
  const [descriptionMd, setDescriptionMd] = React.useState("");
  const [startAt, setStartAt] = React.useState("");
  const [endAt, setEndAt] = React.useState("");
  const [capacity, setCapacity] = React.useState("16");
  const [price, setPrice] = React.useState("0");
  const [status, setStatus] = React.useState<EventRecord["status"]>("draft");
  const [checkinCode, setCheckinCode] = React.useState("");
  const [confirmCancel, setConfirmCancel] = React.useState(false);
  const initializedFor = React.useRef<string | null>(null);

  const sitesQ = useQuery({ queryKey: ["event-sites"], queryFn: fetchSites });
  const listQ = useQuery({
    queryKey: ["events"],
    queryFn: async () => {
      const res = await api.get("/api/tenant/v1/events");
      const data = res.data as { items?: EventRecord[] } | EventRecord[] | null;
      return Array.isArray(data) ? data : (data?.items ?? []);
    },
    enabled: isEdit,
  });
  const regsQ = useQuery({
    queryKey: ["event-registrations", id],
    queryFn: async () => {
      const res = await api.get(`/api/tenant/v1/events/${id}/registrations`);
      const data = res.data as { items?: EventRegistration[] } | EventRegistration[] | null;
      return Array.isArray(data) ? data : (data?.items ?? []);
    },
    enabled: isEdit,
  });

  const ev = id ? listQ.data?.find((e) => e.id === id) : undefined;

  React.useEffect(() => {
    if (!ev || initializedFor.current === ev.id) return;
    initializedFor.current = ev.id;
    setTitle(ev.title);
    setSlug(ev.slug);
    setCategory(ev.category);
    setSiteId(ev.site_id ?? "");
    setLocationLabel(ev.location_label);
    setCoverUrl(ev.cover_url);
    setDescriptionMd(ev.description_md);
    setStartAt(toLocalDatetimeInput(ev.start_at));
    setEndAt(toLocalDatetimeInput(ev.end_at));
    setCapacity(String(ev.capacity));
    setPrice(String(ev.price));
    setStatus(ev.status);
  }, [ev]);

  const save = useMutation({
    mutationFn: async () => {
      const payload = {
        title: title.trim(),
        slug: slug.trim(),
        category,
        site_id: siteId || null,
        location_label: locationLabel.trim(),
        cover_url: coverUrl.trim(),
        description_md: descriptionMd,
        start_at: startAt ? new Date(startAt).toISOString() : null,
        end_at: endAt ? new Date(endAt).toISOString() : null,
        capacity: Number(capacity),
        price: Number(price),
        status: status === "cancelled" ? "draft" : status,
      };
      if (isEdit && id) return api.put(`/api/tenant/v1/events/${id}`, payload);
      return api.post("/api/tenant/v1/events", payload);
    },
    onSuccess: () => {
      toast({ title: isEdit ? "Event diperbarui" : "Event dibuat", tone: "ok" });
      void qc.invalidateQueries({ queryKey: ["events"] });
      void navigate({ to: "/events" });
    },
    onError: (err) =>
      toast({
        title: "Gagal menyimpan event",
        description: apiErrorMessage(err, "Periksa judul, jadwal, dan kuota."),
        tone: "danger",
      }),
  });

  const cancelEv = useMutation({
    mutationFn: async () => {
      if (!id) return;
      await api.post(`/api/tenant/v1/events/${id}/cancel`);
    },
    onSuccess: () => {
      toast({ title: "Event dibatalkan", tone: "ok" });
      setConfirmCancel(false);
      void qc.invalidateQueries({ queryKey: ["events"] });
      void navigate({ to: "/events" });
    },
    onError: (err) =>
      toast({
        title: "Gagal membatalkan event",
        description: apiErrorMessage(err, "Coba lagi."),
        tone: "danger",
      }),
  });

  const approveReg = useMutation({
    mutationFn: async (regId: string) => {
      await api.post(`/api/tenant/v1/events/${id}/registrations/${regId}/approve`);
    },
    onSuccess: () => {
      toast({ title: "Pembayaran dikonfirmasi", tone: "ok" });
      void qc.invalidateQueries({ queryKey: ["event-registrations", id] });
      void qc.invalidateQueries({ queryKey: ["events"] });
    },
    onError: (err) =>
      toast({
        title: "Gagal konfirmasi bayar",
        description: apiErrorMessage(err, "Coba lagi."),
        tone: "danger",
      }),
  });

  const checkin = useMutation({
    mutationFn: async () => {
      await api.post("/api/tenant/v1/events/checkin", { code: checkinCode.trim() });
    },
    onSuccess: () => {
      toast({ title: "Check-in berhasil", tone: "ok" });
      setCheckinCode("");
      void qc.invalidateQueries({ queryKey: ["event-registrations", id] });
    },
    onError: (err) =>
      toast({
        title: "Check-in gagal",
        description: apiErrorMessage(err, "Cek kode tiket atau status bayar."),
        tone: "danger",
      }),
  });

  const siteOptions: FilterDropdownOption[] = (sitesQ.data ?? []).map((s) => ({
    value: s.id,
    label: s.name,
  }));

  if (isEdit && listQ.isLoading) {
    return (
      <div className="animate-page mx-auto flex w-full max-w-[1000px] flex-col gap-6">
        <Card>
          <Card.Body>
            <LoadingState rows={6} />
          </Card.Body>
        </Card>
      </div>
    );
  }

  if (isEdit && listQ.isError) {
    return (
      <div className="animate-page mx-auto flex w-full max-w-[1000px] flex-col gap-6">
        <ErrorState error={listQ.error} onRetry={() => void listQ.refetch()} />
      </div>
    );
  }

  if (isEdit && listQ.isSuccess && !ev) {
    return (
      <div className="animate-page mx-auto flex w-full max-w-[1000px] flex-col gap-6">
        <EmptyState
          title="Event tidak ditemukan"
          hint="Event mungkin sudah dihapus atau tautannya salah."
          action={
            <Button variant="secondary" onClick={() => void navigate({ to: "/events" })}>
              Kembali ke daftar
            </Button>
          }
        />
      </div>
    );
  }

  const isCancelled = ev?.status === "cancelled";
  const regs = regsQ.data ?? [];

  return (
    <div className="animate-page mx-auto flex w-full max-w-[1000px] flex-col gap-6 pb-8">
      <PageHeader
        title={isEdit ? "Kelola Event" : "Buat Event Baru"}
        description="Turnamen, workshop, atau clinic dengan kuota peserta & tiket check-in QR."
      />
      {sitesQ.isError ? (
        <ErrorState
          error={sitesQ.error}
          title="Daftar cabang gagal dimuat"
          onRetry={() => void sitesQ.refetch()}
        />
      ) : null}

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,640px)_minmax(0,1fr)]">
        <div className="flex flex-col gap-4">
          <Card>
            <Card.Header title="Informasi Event" />
            <Card.Body className="flex flex-col gap-3.5">
              <ImageField
                label="Cover event"
                hint="PNG/JPG/WebP maks 8 MB"
                value={coverUrl}
                alt={title || "Cover event"}
                folder="events"
                onChange={setCoverUrl}
              />
              <Field label="Judul event" required>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Mis. Americano Padel Sunset Vol. 1"
                  disabled={isCancelled}
                />
              </Field>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="Kategori">
                  <FilterDropdown
                    fullWidth
                    hideEmptyOption
                    ariaLabel="Pilih kategori event"
                    placeholder="Pilih kategori"
                    value={category}
                    onChange={setCategory}
                    options={CATEGORY_OPTIONS}
                  />
                </Field>
                <Field label="Cabang (opsional)">
                  <FilterDropdown
                    fullWidth
                    ariaLabel="Pilih cabang"
                    placeholder="Semua cabang"
                    value={siteId}
                    onChange={setSiteId}
                    options={siteOptions}
                  />
                </Field>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="Slug URL" hint="Otomatis dari judul bila kosong.">
                  <Input
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                    placeholder="americano-padel-sunset"
                    className="font-mono text-xs"
                    disabled={isCancelled}
                  />
                </Field>
                <Field label="Lokasi / Area">
                  <Input
                    value={locationLabel}
                    onChange={(e) => setLocationLabel(e.target.value)}
                    placeholder="Mis. Court 1–3"
                    disabled={isCancelled}
                  />
                </Field>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="Waktu mulai" required>
                  <Input
                    type="datetime-local"
                    value={startAt}
                    onChange={(e) => setStartAt(e.target.value)}
                    disabled={isCancelled}
                  />
                </Field>
                <Field label="Waktu selesai" required>
                  <Input
                    type="datetime-local"
                    value={endAt}
                    onChange={(e) => setEndAt(e.target.value)}
                    disabled={isCancelled}
                  />
                </Field>
              </div>
            </Card.Body>
          </Card>

          <Card>
            <Card.Header title="Deskripsi" meta="Mendukung format heading, list, dan preview." />
            <Card.Body>
              <MarkdownEditor value={descriptionMd} onChange={setDescriptionMd} rows={10} />
            </Card.Body>
          </Card>
        </div>

        <div className="flex flex-col gap-4">
          <Card>
            <Card.Header title="Publikasi" />
            <Card.Body className="flex flex-col gap-3">
              <div className="flex items-center justify-between text-xs">
                <span className="text-inkSecondary dark:text-darkSecondary">Status event</span>
                {eventStatusBadge(status)}
              </div>
              {!isCancelled ? (
                <SegmentedControl<"draft" | "published" | "closed">
                  ariaLabel="Status event"
                  value={status === "cancelled" ? "draft" : status}
                  onChange={setStatus}
                  options={[
                    { value: "draft", label: "Draft" },
                    { value: "published", label: "Tayang" },
                    { value: "closed", label: "Tutup" },
                  ]}
                />
              ) : null}
            </Card.Body>
          </Card>

          <Card>
            <Card.Header title="Kuota & Tiket" />
            <Card.Body className="flex flex-col gap-3">
              <Field
                label="Kuota peserta"
                hint={ev ? `Terdaftar saat ini: ${ev.registered_count}` : undefined}
              >
                <Input
                  type="number"
                  min={Math.max(1, ev?.registered_count ?? 1)}
                  value={capacity}
                  onChange={(e) => setCapacity(e.target.value)}
                  className="font-tabular"
                  disabled={isCancelled}
                />
              </Field>
              <Field label="Harga tiket (Rp)" hint="Isi 0 untuk event gratis.">
                <Input
                  type="number"
                  min={0}
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="font-tabular"
                  disabled={isCancelled}
                />
              </Field>
              {ev ? (
                <p className="text-xs font-tabular text-inkSecondary dark:text-darkSecondary">
                  Pendapatan lunas:{" "}
                  <strong className="text-inkPrimary dark:text-darkInk">
                    {formatIDR(ev.revenue_paid)}
                  </strong>
                </p>
              ) : null}
            </Card.Body>
          </Card>
        </div>
      </div>

      {isEdit ? (
        <Card>
          <Card.Header
            title={`Peserta & Check-in (${regs.length})`}
            action={
              <div className="flex items-center gap-2">
                <Input
                  value={checkinCode}
                  onChange={(e) => setCheckinCode(e.target.value)}
                  placeholder="EVT-XXXXXX"
                  className="h-8 w-36 font-mono text-xs uppercase"
                />
                <Button
                  size="xs"
                  leadingIcon={<IconScan size={13} />}
                  disabled={checkin.isPending || !checkinCode.trim()}
                  onClick={() => checkin.mutate()}
                >
                  Check-in
                </Button>
              </div>
            }
          />
          <Card.Body>
            {regsQ.isLoading ? (
              <LoadingState rows={3} />
            ) : regsQ.isError ? (
              <ErrorState
                error={regsQ.error}
                title="Pendaftaran gagal dimuat"
                onRetry={() => void regsQ.refetch()}
              />
            ) : regs.length === 0 ? (
              <EmptyState title="Belum ada peserta terdaftar" />
            ) : (
              <ul className="divide-y divide-hairline dark:divide-darkHairline">
                {regs.map((r) => {
                  const badge = PAY_BADGE[r.payment_status] ?? {
                    label: r.payment_status,
                    tone: "neutral" as const,
                  };
                  return (
                    <li
                      key={r.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-inkPrimary dark:text-darkInk">
                          {r.name}{" "}
                          <span className="text-xs font-normal text-inkSecondary dark:text-darkSecondary">
                            · {r.qty} tiket
                          </span>
                        </p>
                        <p className="text-xs text-inkSecondary dark:text-darkSecondary">
                          {r.email} {r.phone ? `· ${r.phone}` : ""} ·{" "}
                          <span className="font-mono">{r.checkin_code}</span>
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge tone={badge.tone}>{badge.label}</Badge>
                        {r.checked_in_at ? (
                          <Badge tone="info" dot={false}>
                            Hadir
                          </Badge>
                        ) : null}
                        {r.payment_status === "pending" && !isCancelled ? (
                          <Button
                            size="xs"
                            variant="secondary"
                            leadingIcon={<IconCheck size={12} />}
                            disabled={approveReg.isPending}
                            onClick={() => approveReg.mutate(r.id)}
                          >
                            Approve Bayar
                          </Button>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card.Body>
        </Card>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-hairline pt-4 dark:border-darkHairline">
        <div>
          {isEdit && !isCancelled ? (
            <Button type="button" variant="danger" size="sm" onClick={() => setConfirmCancel(true)}>
              Batalkan event
            </Button>
          ) : null}
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => void navigate({ to: "/events" })}
          >
            Kembali
          </Button>
          {!isCancelled ? (
            <Button
              type="button"
              size="sm"
              disabled={
                save.isPending ||
                sitesQ.isLoading ||
                sitesQ.isError ||
                !title.trim() ||
                !startAt ||
                !endAt
              }
              loading={save.isPending}
              loadingLabel="Menyimpan event"
              onClick={() => save.mutate()}
            >
              Simpan
            </Button>
          ) : null}
        </div>
      </div>

      <ConfirmDialog
        open={confirmCancel}
        title="Batalkan event ini?"
        description={
          title ? `Event "${title}" akan ditutup dan tidak bisa diedit lagi.` : undefined
        }
        confirmLabel="Batalkan event"
        destructive
        busy={cancelEv.isPending}
        onClose={() => setConfirmCancel(false)}
        onConfirm={() => cancelEv.mutate()}
      />
    </div>
  );
}
