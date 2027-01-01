import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import { fetchSites } from "@/features/site/service";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Badge } from "@/shared/Badge";
import { Button } from "@/shared/Button";
import { Card } from "@/shared/Card";
import type { TimelineCell, TimelineCol, TimelineRow } from "@/shared/chart";
import { heatColor, ResourceTimeline } from "@/shared/chart";
import { ConfirmDialog, Dialog } from "@/shared/Dialog";
import { FilterDropdown } from "@/shared/FilterDropdown";
import { ActionIconButton } from "@/shared/HoverActions";
import { Field, Input } from "@/shared/Input";
import {
  IconBuilding,
  IconCheck,
  IconChevronRight,
  IconClose,
  IconLayers,
  IconPlus,
  IconTrash,
} from "@/shared/icons";
import { PageHeader } from "@/shared/PageHeader";
import { SegmentedControl } from "@/shared/SegmentedControl";
import { SidePanel } from "@/shared/SidePanel";
import { EmptyState, ErrorState, LoadingState } from "@/shared/States";
import { useToast } from "@/shared/Toast";

interface Slot {
  id: string;
  site_id?: string;
  resource_id: string;
  resource_name?: string | null;
  instructor_id?: string | null;
  instructor_name?: string;
  substitute_instructor_id?: string | null;
  substitute_reason?: string;
  start_at: string;
  end_at: string;
  cap_total: number;
  cap_booked: number;
  min_participants?: number;
  cutoff_hours?: number;
  min_action?: "warn" | "auto_cancel" | string;
  min_checked_at?: string | null;
  status: "open" | "closed" | string;
}

interface InstructorOption {
  id: string;
  name: string;
  specialty?: string;
  is_active?: boolean;
}

interface Resource {
  id: string;
  site_id?: string;
  name: string;
  type?: string;
}

type SlotFilter = "semua" | "open" | "closed";

const WEEKDAY_SHORT = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

/** Hari per halaman. Tiap chunk diambil & di-cache terpisah. */
const PAGE_DAYS = 14;
/** Batas halaman ke belakang / ke depan (±13 halaman ≈ ±182 hari). */
const MAX_PAGE = 13;
const MIN_PAGE = -13;

function dateKey(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

function timeLabel(iso: string): string {
  return new Date(iso).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
}

/** Senin sebagai awal minggu — dipakai sebagai jangkar halaman. */
function startOfWeek(d: Date): Date {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const wd = x.getDay();
  x.setDate(x.getDate() + (wd === 0 ? -6 : 1 - wd));
  return x;
}

function addDays(d: Date, n: number): Date {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

function PanelSummary({
  total,
  openCount,
  closedCount,
  booked,
  cap,
}: {
  total: number;
  openCount: number;
  closedCount: number;
  booked: number;
  cap: number;
}) {
  const pct = cap > 0 ? Math.round((booked / cap) * 100) : 0;
  return (
    <div className="rounded-[14px] border border-hairline dark:border-darkHairline bg-canvas/60 dark:bg-darkCanvas/60 p-3.5">
      <div className="flex items-baseline justify-between gap-2">
        <p className="font-display text-lg font-semibold leading-none tracking-[-0.02em] font-tabular text-inkPrimary dark:text-darkInk">
          {pct}%
          <span className="ml-1.5 font-body text-xs font-normal text-inkSecondary dark:text-darkSecondary">
            terisi
          </span>
        </p>
        <p className="text-xs font-tabular text-inkSecondary dark:text-darkSecondary">
          {booked} / {cap} kapasitas
        </p>
      </div>

      <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-subtle dark:bg-darkSubtle">
        <span
          className="block h-full rounded-full transition-[width] duration-[var(--dur-base)] ease-soft"
          style={{
            width: `${Math.min(100, pct)}%`,
            background: pct >= 70 ? "var(--status-ok-fg)" : "var(--color-tealAccent)",
          }}
        />
      </div>

      <div className="mt-2.5 flex items-center gap-3 text-[12px] text-inkSecondary dark:text-darkSecondary">
        <span className="font-tabular">{total} slot</span>
        <span aria-hidden="true">·</span>
        <span className="inline-flex items-center gap-1 font-tabular text-inkPrimary dark:text-darkInk">
          <span className="h-1.5 w-1.5 rounded-full bg-[var(--status-ok-fg)]" aria-hidden="true" />
          {openCount} buka
        </span>
        {closedCount > 0 ? (
          <>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 font-tabular">
              <span
                className="h-1.5 w-1.5 rounded-full bg-[var(--status-neutral-fg)]"
                aria-hidden="true"
              />
              {closedCount} tutup
            </span>
          </>
        ) : null}
      </div>
    </div>
  );
}

export default function CalendarPage() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const { user } = useAuth();
  const canEdit = user?.role === "owner";

  const [focusToken, setFocusToken] = React.useState(0);
  const [stepScroll, setStepScroll] = React.useState<{ dir: -1 | 1; n: number } | null>(null);
  const [siteFilter, setSiteFilter] = React.useState("");
  const [resourceFilter, setResourceFilter] = React.useState("");
  const [detail, setDetail] = React.useState<{ rowId: string; colId: string } | null>(null);

  // SidePanel controls
  const [slotFilter, setSlotFilter] = React.useState<SlotFilter>("semua");
  const [showGen, setShowGen] = React.useState(false);
  const [startHour, setStartHour] = React.useState("8");
  const [endHour, setEndHour] = React.useState("22");
  const [pendingDelete, setPendingDelete] = React.useState<Slot | null>(null);
  const [subTarget, setSubTarget] = React.useState<Slot | null>(null);
  const [subInstructorId, setSubInstructorId] = React.useState("");
  const [subReason, setSubReason] = React.useState("");
  const [busySlotId, setBusySlotId] = React.useState<string | null>(null);

  const today = React.useMemo(() => new Date(), []);
  const todayKey = dateKey(today);
  const anchor = React.useMemo(() => startOfWeek(today), [today]);

  const pageRange = React.useCallback(
    (index: number) => ({
      from: addDays(anchor, index * PAGE_DAYS),
      to: addDays(anchor, (index + 1) * PAGE_DAYS - 1),
    }),
    [anchor],
  );

  const calendarKey = React.useMemo(() => ["calendar", dateKey(anchor)], [anchor]);

  const query = useInfiniteQuery({
    queryKey: calendarKey,
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      const { from, to } = pageRange(pageParam);
      const isoFrom = new Date(from.getFullYear(), from.getMonth(), from.getDate()).toISOString();
      const isoTo = new Date(
        to.getFullYear(),
        to.getMonth(),
        to.getDate(),
        23,
        59,
        59,
      ).toISOString();
      const res = await api.get(
        `/api/tenant/v1/slots?from=${encodeURIComponent(isoFrom)}&to=${encodeURIComponent(isoTo)}`,
      );
      return {
        index: pageParam,
        from,
        to,
        items: (res.data?.items ?? res.data ?? []) as Slot[],
      };
    },
    getNextPageParam: (last) => (last.index + 1 <= MAX_PAGE ? last.index + 1 : undefined),
    getPreviousPageParam: (first) => (first.index - 1 >= MIN_PAGE ? first.index - 1 : undefined),
  });

  const invalidateCalendar = () => {
    void qc.invalidateQueries({ queryKey: calendarKey });
  };

  const sitesQ = useQuery({
    queryKey: ["calendar-sites"],
    queryFn: fetchSites,
    staleTime: 5 * 60_000,
  });

  const resourcesQ = useQuery({
    queryKey: ["calendar-resources"],
    queryFn: async () => {
      const res = await api.get("/api/tenant/v1/resources");
      return (res.data?.items ?? res.data ?? []) as Resource[];
    },
  });

  const instructorsQ = useQuery({
    queryKey: ["calendar-instructors"],
    queryFn: async () => {
      const res = await api.get("/api/tenant/v1/instructors");
      return (res.data?.items ?? res.data ?? []) as InstructorOption[];
    },
    enabled: canEdit,
  });

  const instructorMap = React.useMemo(
    () => new Map((instructorsQ.data ?? []).map((i) => [i.id, i.name])),
    [instructorsQ.data],
  );

  const assignInstructor = useMutation({
    mutationFn: async ({ slotId, instructorId }: { slotId: string; instructorId: string }) => {
      setBusySlotId(slotId);
      await api.put(`/api/tenant/v1/slots/${slotId}`, { instructor_id: instructorId });
    },
    onSuccess: () => {
      toast({ title: "Instruktur slot diperbarui", tone: "ok" });
      invalidateCalendar();
    },
    onError: () => toast({ title: "Gagal menetapkan instruktur", tone: "danger" }),
    onSettled: () => setBusySlotId(null),
  });

  const updateMinAction = useMutation({
    mutationFn: async ({ slotId, minAction }: { slotId: string; minAction: string }) => {
      setBusySlotId(slotId);
      await api.put(`/api/tenant/v1/slots/${slotId}`, { min_action: minAction });
    },
    onSuccess: () => {
      toast({ title: "Aksi minimum peserta diperbarui", tone: "ok" });
      invalidateCalendar();
    },
    onError: () => toast({ title: "Gagal memperbarui aksi minimum", tone: "danger" }),
    onSettled: () => setBusySlotId(null),
  });

  const checkMin = useMutation({
    mutationFn: async (slotId: string) => {
      setBusySlotId(slotId);
      const res = await api.post(`/api/tenant/v1/slots/${slotId}/check-minimum`, {});
      return res.data as {
        checked: number;
        warned: number;
        auto_cancelled: number;
        credits_refunded: number;
      };
    },
    onSuccess: (d) => {
      if (d?.auto_cancelled > 0) {
        toast({
          title: "Slot dibatalkan otomatis (kurang minimum)",
          description:
            d.credits_refunded > 0 ? `${d.credits_refunded} kredit dikembalikan.` : undefined,
          tone: "warn",
        });
      } else if (d?.warned > 0) {
        toast({ title: "Peringatan: peserta masih di bawah minimum", tone: "warn" });
      } else {
        toast({ title: "Minimum peserta aman / belum jatuh cut-off", tone: "ok" });
      }
      invalidateCalendar();
    },
    onError: () => toast({ title: "Gagal mengecek minimum peserta", tone: "danger" }),
    onSettled: () => setBusySlotId(null),
  });

  const assignSubstitute = useMutation({
    mutationFn: async () => {
      if (!subTarget) return;
      await api.post(`/api/tenant/v1/instructors/slots/${subTarget.id}/substitute`, {
        substitute_instructor_id: subInstructorId,
        reason: subReason.trim(),
      });
    },
    onSuccess: () => {
      toast({ title: "Instruktur pengganti ditetapkan", tone: "ok" });
      setSubTarget(null);
      setSubInstructorId("");
      setSubReason("");
      invalidateCalendar();
    },
    onError: () =>
      toast({
        title: "Gagal menetapkan pengganti",
        description: "Cek kemungkinan bentrok jadwal atau pilih coach lain.",
        tone: "danger",
      }),
  });

  const generate = useMutation({
    mutationFn: async (input: { resource_id: string; date: string }) => {
      await api.post("/api/tenant/v1/slots/generate", {
        resource_id: input.resource_id,
        date: input.date,
        start_hour: Number(startHour),
        end_hour: Number(endHour),
      });
    },
    onSuccess: (_d, vars) => {
      toast({
        title: "Slot dibuat",
        description: `${vars.date} · ${startHour}:00–${endHour}:00`,
        tone: "ok",
      });
      setShowGen(false);
      invalidateCalendar();
    },
    onError: () =>
      toast({
        title: "Generate gagal",
        description: "Periksa jam mulai (0–23) dan jam selesai (1–24).",
        tone: "danger",
      }),
  });

  const toggleStatus = useMutation({
    mutationFn: async (slot: Slot) => {
      setBusySlotId(slot.id);
      await api.put(`/api/tenant/v1/slots/${slot.id}`, {
        status: slot.status === "open" ? "closed" : "open",
      });
    },
    onSuccess: () => {
      toast({ title: "Status slot diperbarui", tone: "ok" });
      invalidateCalendar();
    },
    onError: () =>
      toast({
        title: "Gagal memperbarui slot",
        description: "Coba lagi beberapa saat.",
        tone: "danger",
      }),
    onSettled: () => setBusySlotId(null),
  });

  const bulkStatus = useMutation({
    mutationFn: async ({ targets, status }: { targets: Slot[]; status: "open" | "closed" }) => {
      await Promise.all(
        targets.map((slot) => api.put(`/api/tenant/v1/slots/${slot.id}`, { status })),
      );
      return { count: targets.length, status };
    },
    onSuccess: ({ count, status }) => {
      toast({
        title: status === "closed" ? `${count} slot ditutup` : `${count} slot dibuka`,
        tone: "ok",
      });
      invalidateCalendar();
    },
    onError: () =>
      toast({
        title: "Aksi massal gagal",
        description: "Sebagian atau seluruh slot gagal diperbarui.",
        tone: "danger",
      }),
  });

  const removeSlot = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/api/tenant/v1/slots/${id}`);
    },
    onSuccess: () => {
      toast({ title: "Slot dihapus", tone: "ok" });
      setPendingDelete(null);
      invalidateCalendar();
    },
    onError: () =>
      toast({
        title: "Gagal menghapus slot",
        description: "Slot yang sudah memiliki booking tidak dapat dihapus.",
        tone: "danger",
      }),
  });

  const siteMap = React.useMemo(
    () => new Map((sitesQ.data ?? []).map((s) => [s.id, s.name])),
    [sitesQ.data],
  );
  const resourceMap = React.useMemo(
    () => new Map((resourcesQ.data ?? []).map((r) => [r.id, r])),
    [resourcesQ.data],
  );

  const allSlots = React.useMemo(
    () => (query.data?.pages ?? []).flatMap((p) => p.items),
    [query.data],
  );

  const slots = React.useMemo(
    () =>
      allSlots.filter((s) => {
        const resSite = s.site_id ?? resourceMap.get(s.resource_id)?.site_id;
        if (siteFilter && resSite !== siteFilter) return false;
        if (resourceFilter && s.resource_id !== resourceFilter) return false;
        return true;
      }),
    [allSlots, siteFilter, resourceFilter, resourceMap],
  );

  const resourceOptions = React.useMemo(() => {
    const list = (resourcesQ.data ?? []).filter((r) =>
      siteFilter ? r.site_id === siteFilter : true,
    );
    return list.map((r) => {
      const sName = r.site_id ? siteMap.get(r.site_id) : undefined;
      return {
        value: r.id,
        label: !siteFilter && sName ? `${r.name} · ${sName}` : r.name,
      };
    });
  }, [resourcesQ.data, siteFilter, siteMap]);

  const windowStart = query.data?.pages[0]?.from ?? pageRange(0).from;
  const lastPage = query.data?.pages[query.data.pages.length - 1];
  const windowEnd = lastPage?.to ?? pageRange(0).to;

  /* ---------- kolom: seluruh hari yang sudah dimuat ---------- */
  const cols = React.useMemo<TimelineCol[]>(() => {
    const out: TimelineCol[] = [];
    const total = Math.round((windowEnd.getTime() - windowStart.getTime()) / 86_400_000);
    for (let i = 0; i <= total; i += 1) {
      const d = addDays(windowStart, i);
      const wd = d.getDay();
      out.push({
        id: dateKey(d),
        day: String(d.getDate()),
        weekday: WEEKDAY_SHORT[wd] ?? "",
        isToday: dateKey(d) === todayKey,
        isWeekend: wd === 0 || wd === 6,
        startsWeek: wd === 1,
      });
    }
    return out;
  }, [windowStart, windowEnd, todayKey]);

  /* ---------- baris: resource dikelompokkan per cabang ---------- */
  const rows = React.useMemo<TimelineRow[]>(() => {
    const seen = new Map<string, TimelineRow>();
    for (const s of slots) {
      if (!seen.has(s.resource_id)) {
        const res = resourceMap.get(s.resource_id);
        const name = s.resource_name ?? res?.name ?? `Resource ${s.resource_id.slice(0, 6)}`;
        const sid = s.site_id ?? res?.site_id;
        const sName = sid ? (siteMap.get(sid) ?? "Cabang") : undefined;
        seen.set(s.resource_id, {
          id: s.resource_id,
          label: name,
          meta: res?.type ? res.type.charAt(0).toUpperCase() + res.type.slice(1) : undefined,
          group: siteFilter ? undefined : sName,
        });
      }
    }
    return [...seen.values()].sort((a, b) => {
      const g = (a.group ?? "").localeCompare(b.group ?? "");
      return g !== 0 ? g : a.label.localeCompare(b.label);
    });
  }, [slots, resourceMap, siteMap, siteFilter]);

  const cells = React.useMemo<TimelineCell[]>(() => {
    const agg = new Map<string, TimelineCell>();
    for (const s of slots) {
      const colId = dateKey(new Date(s.start_at));
      const key = `${s.resource_id}|${colId}`;
      const cur = agg.get(key) ?? {
        rowId: s.resource_id,
        colId,
        booked: 0,
        total: 0,
        closed: true,
      };
      if (s.status !== "closed") {
        cur.booked += s.cap_booked;
        cur.total += s.cap_total;
        cur.closed = false;
      } else if (cur.total === 0) {
        cur.closed = true;
      }
      agg.set(key, cur);
    }
    return [...agg.values()];
  }, [slots]);

  const stats = React.useMemo(() => {
    const open = slots.filter((s) => s.status !== "closed");
    const booked = open.reduce((s, x) => s + x.cap_booked, 0);
    const capacity = open.reduce((s, x) => s + x.cap_total, 0);
    return { booked, capacity, count: open.length };
  }, [slots]);

  /* ---------- detail hari terpilih ---------- */
  const detailSlots = React.useMemo(() => {
    if (!detail) return [];
    return slots
      .filter(
        (s) => s.resource_id === detail.rowId && dateKey(new Date(s.start_at)) === detail.colId,
      )
      .sort((a, b) => a.start_at.localeCompare(b.start_at));
  }, [slots, detail]);

  const filteredDetailSlots = React.useMemo(() => {
    if (slotFilter === "semua") return detailSlots;
    return detailSlots.filter((s) => s.status === slotFilter);
  }, [detailSlots, slotFilter]);

  const detailOpenSlots = detailSlots.filter((s) => s.status !== "closed");
  const detailClosedSlots = detailSlots.filter((s) => s.status === "closed");
  const detailBooked = detailSlots.reduce((s, x) => s + x.cap_booked, 0);
  const detailCap = detailOpenSlots.reduce((s, x) => s + x.cap_total, 0);

  const detailRow = rows.find((r) => r.id === detail?.rowId);
  const detailRes = detail ? resourceMap.get(detail.rowId) : undefined;
  const detailSiteName = detailRes?.site_id ? siteMap.get(detailRes.site_id) : undefined;
  const detailDate = detail
    ? new Date(`${detail.colId}T00:00:00`).toLocaleDateString("id-ID", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "";

  const occupancy = stats.capacity > 0 ? stats.booked / stats.capacity : 0;
  const hasFilters = Boolean(siteFilter || resourceFilter);

  const openCell = (rowId: string, colId: string) => {
    setDetail({ rowId, colId });
    setSlotFilter("semua");
    setShowGen(false);
  };

  function needRange(direction: "past" | "future") {
    if (direction === "past" && query.hasPreviousPage && !query.isFetchingPreviousPage) {
      void query.fetchPreviousPage();
    } else if (direction === "future" && query.hasNextPage && !query.isFetchingNextPage) {
      void query.fetchNextPage();
    }
  }

  const showGenerateForm = canEdit && detail !== null && (detailSlots.length === 0 || showGen);

  return (
    <div className="animate-page space-y-6">
      <PageHeader
        title="Kalender"
        description="Pantau okupansi tiap resource lintas cabang dan kelola slot langsung per jam."
      />

      {query.isError && query.data ? (
        <ErrorState
          error={query.error}
          title="Sebagian jadwal gagal diperbarui"
          onRetry={() => void query.refetch()}
        />
      ) : null}
      {sitesQ.isError ? (
        <ErrorState
          error={sitesQ.error}
          title="Daftar cabang gagal dimuat"
          onRetry={() => void sitesQ.refetch()}
        />
      ) : null}
      {resourcesQ.isError ? (
        <ErrorState
          error={resourcesQ.error}
          title="Daftar resource gagal dimuat"
          onRetry={() => void resourcesQ.refetch()}
        />
      ) : null}
      {instructorsQ.isError ? (
        <ErrorState
          error={instructorsQ.error}
          title="Daftar instruktur gagal dimuat"
          onRetry={() => void instructorsQ.refetch()}
        />
      ) : null}

      <Card>
        {/* Header card terpadu: filter SSOT di kiri, ringkasan & navigasi di kanan */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-hairline dark:border-darkHairline px-3.5 py-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <FilterDropdown
              ariaLabel="Filter cabang"
              placeholder="Semua cabang"
              icon={<IconBuilding size={13} />}
              value={siteFilter}
              onChange={(v) => {
                setSiteFilter(v);
                setResourceFilter("");
              }}
              options={(sitesQ.data ?? []).map((s) => ({ value: s.id, label: s.name }))}
            />
            <FilterDropdown
              ariaLabel="Filter resource"
              placeholder="Semua resource"
              icon={<IconLayers size={13} />}
              value={resourceFilter}
              onChange={setResourceFilter}
              options={resourceOptions}
            />
            {hasFilters ? (
              <Button
                size="xs"
                variant="ghost"
                onClick={() => {
                  setSiteFilter("");
                  setResourceFilter("");
                }}
              >
                Reset
              </Button>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <span className="hidden items-baseline gap-1.5 text-[12px] text-inkSecondary dark:text-darkSecondary sm:flex">
              <span>Terisi</span>
              <strong className="font-display text-xs font-semibold font-tabular text-inkPrimary dark:text-darkInk">
                {query.isLoading || (query.isError && !query.data)
                  ? "—"
                  : `${Math.round(occupancy * 100)}%`}
              </strong>
              <span className="font-tabular">
                {query.isLoading || (query.isError && !query.data)
                  ? ""
                  : `(${stats.booked}/${stats.capacity})`}
              </span>
            </span>

            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Minggu sebelumnya"
                title="Minggu sebelumnya"
                onClick={() => setStepScroll((p) => ({ dir: -1, n: (p?.n ?? 0) + 1 }))}
                className="inline-flex h-7 w-7 items-center justify-center rounded-[14px] border border-hairline dark:border-darkHairline bg-subtle dark:bg-darkSubtle text-inkSecondary dark:text-darkSecondary transition-colors ease-soft hover:border-tealAccent hover:text-inkPrimary dark:hover:text-darkInk"
              >
                <IconChevronRight size={13} className="rotate-180" />
              </button>
              <Button size="xs" variant="secondary" onClick={() => setFocusToken((t) => t + 1)}>
                Hari ini
              </Button>
              <button
                type="button"
                aria-label="Minggu berikutnya"
                title="Minggu berikutnya"
                onClick={() => setStepScroll((p) => ({ dir: 1, n: (p?.n ?? 0) + 1 }))}
                className="inline-flex h-7 w-7 items-center justify-center rounded-[14px] border border-hairline dark:border-darkHairline bg-subtle dark:bg-darkSubtle text-inkSecondary dark:text-darkSecondary transition-colors ease-soft hover:border-tealAccent hover:text-inkPrimary dark:hover:text-darkInk"
              >
                <IconChevronRight size={13} />
              </button>
            </div>
          </div>
        </div>

        <Card.Body className="p-0">
          {query.isLoading ? (
            <div className="p-4">
              <LoadingState rows={5} />
            </div>
          ) : query.isError && !query.data ? (
            <ErrorState
              error={query.error}
              title="Kalender gagal dimuat"
              onRetry={() => void query.refetch()}
            />
          ) : rows.length === 0 ? (
            <EmptyState
              title={hasFilters ? "Tidak ada hasil" : "Belum ada slot"}
              hint={hasFilters ? "Tidak ada slot untuk filter ini." : "Slot akan muncul di sini."}
              action={
                hasFilters ? (
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setSiteFilter("");
                      setResourceFilter("");
                    }}
                  >
                    Reset filter
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <ResourceTimeline
              rows={rows}
              cols={cols}
              cells={cells}
              todayId={todayKey}
              focusTodayToken={focusToken}
              stepScroll={stepScroll}
              onSelect={openCell}
              onNeedRange={needRange}
            />
          )}
        </Card.Body>
      </Card>

      {/* SidePanel kelola slot per jam */}
      <SidePanel
        open={detail !== null}
        onClose={() => setDetail(null)}
        title={detailRow?.label ?? "Detail slot"}
        description={[detailSiteName, detailDate].filter(Boolean).join(" · ")}
        footer={
          canEdit && detailSlots.length > 0 ? (
            <>
              {detailClosedSlots.length > 0 ? (
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={bulkStatus.isPending}
                  leadingIcon={<IconCheck size={13} />}
                  onClick={() => bulkStatus.mutate({ targets: detailClosedSlots, status: "open" })}
                >
                  Buka semua ({detailClosedSlots.length})
                </Button>
              ) : null}
              {detailOpenSlots.length > 0 ? (
                <Button
                  size="sm"
                  variant="danger"
                  disabled={bulkStatus.isPending}
                  leadingIcon={<IconClose size={13} />}
                  onClick={() => bulkStatus.mutate({ targets: detailOpenSlots, status: "closed" })}
                >
                  Tutup semua ({detailOpenSlots.length})
                </Button>
              ) : null}
            </>
          ) : undefined
        }
      >
        <div className="flex flex-col gap-4">
          {detailSlots.length > 0 ? (
            <>
              {/* Ringkasan okupansi */}
              <PanelSummary
                total={detailSlots.length}
                openCount={detailOpenSlots.length}
                closedCount={detailClosedSlots.length}
                booked={detailBooked}
                cap={detailCap}
              />

              {/* Filter mini + tombol tambah jam */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <SegmentedControl<SlotFilter>
                  ariaLabel="Filter status slot"
                  value={slotFilter}
                  onChange={setSlotFilter}
                  options={[
                    { value: "semua", label: "Semua" },
                    { value: "open", label: "Buka" },
                    { value: "closed", label: "Tutup" },
                  ]}
                />
                {canEdit ? (
                  <Button
                    size="xs"
                    variant={showGen ? "ghost" : "secondary"}
                    leadingIcon={showGen ? <IconClose size={12} /> : <IconPlus size={12} />}
                    onClick={() => setShowGen((v) => !v)}
                  >
                    {showGen ? "Batal" : "Tambah jam"}
                  </Button>
                ) : null}
              </div>
            </>
          ) : !canEdit ? (
            <EmptyState title="Belum ada slot" hint="Tidak ada slot pada tanggal ini." />
          ) : null}

          {/* Form generate slot inline */}
          {showGenerateForm && detail ? (
            <div className="rounded-[14px] border border-hairline dark:border-darkHairline bg-canvas/50 dark:bg-darkCanvas/50 p-3.5">
              <p className="text-xs font-semibold text-inkPrimary dark:text-darkInk">
                {detailSlots.length === 0 ? "Generate slot harian" : "Tambah rentang jam"}
              </p>
              <p className="mt-0.5 text-[12px] text-inkSecondary dark:text-darkSecondary">
                Slot baru dibuat otomatis untuk tanggal {detail.colId}.
              </p>
              <div className="mt-3 grid grid-cols-2 gap-2.5">
                <Field label="Jam mulai (0–23)">
                  <Input
                    type="number"
                    min={0}
                    max={23}
                    value={startHour}
                    onChange={(e) => setStartHour(e.target.value)}
                    className="h-8 text-xs font-tabular"
                  />
                </Field>
                <Field label="Jam selesai (1–24)">
                  <Input
                    type="number"
                    min={1}
                    max={24}
                    value={endHour}
                    onChange={(e) => setEndHour(e.target.value)}
                    className="h-8 text-xs font-tabular"
                  />
                </Field>
              </div>
              <Button
                size="sm"
                block
                className="mt-3"
                disabled={generate.isPending}
                loading={generate.isPending}
                loadingLabel="Membuat slot"
                onClick={() => generate.mutate({ resource_id: detail.rowId, date: detail.colId })}
              >
                Buat slot
              </Button>
            </div>
          ) : null}

          {/* List slot per jam */}
          {detailSlots.length > 0 ? (
            filteredDetailSlots.length === 0 ? (
              <p className="py-6 text-center text-xs text-inkSecondary dark:text-darkSecondary">
                Tidak ada slot dengan status ini.
              </p>
            ) : (
              <ul className="flex flex-col gap-1.5">
                {filteredDetailSlots.map((s) => {
                  const pct = s.cap_total > 0 ? s.cap_booked / s.cap_total : 0;
                  const full = s.cap_booked >= s.cap_total && s.cap_total > 0;
                  const isClosed = s.status === "closed";
                  const busy = busySlotId === s.id || bulkStatus.isPending;
                  const hasMultiCap = s.cap_total > 1;
                  const dotColor = isClosed
                    ? "var(--status-neutral-fg)"
                    : full
                      ? "var(--status-warn-fg)"
                      : s.cap_booked > 0
                        ? "var(--status-info-fg)"
                        : "var(--status-ok-fg)";
                  const statusText = isClosed
                    ? "Ditutup"
                    : full
                      ? s.cap_total > 1
                        ? `Penuh (${s.cap_booked}/${s.cap_total})`
                        : "Terisi"
                      : s.cap_booked > 0
                        ? `${s.cap_booked}/${s.cap_total} terisi`
                        : "Tersedia";

                  return (
                    <li
                      key={s.id}
                      className={
                        isClosed
                          ? "flex items-center justify-between gap-2.5 rounded-[10px] border border-hairline dark:border-darkHairline bg-canvas/45 dark:bg-darkCanvas/45 px-3 py-2.5 opacity-75 transition-colors ease-soft"
                          : "flex items-center justify-between gap-2.5 rounded-[10px] border border-hairline dark:border-darkHairline bg-surface dark:bg-darkCard px-3 py-2.5 transition-colors ease-soft hover:border-hairline dark:hover:border-darkHairline"
                      }
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span
                            className="h-1.5 w-1.5 shrink-0 rounded-full"
                            style={{ backgroundColor: dotColor }}
                            aria-hidden="true"
                          />
                          <span className="font-tabular text-[13px] font-medium text-inkPrimary dark:text-darkInk">
                            {timeLabel(s.start_at)} – {timeLabel(s.end_at)}
                          </span>
                        </div>

                        <div className="mt-1 flex items-center gap-2 pl-3.5">
                          <span className="text-[12px] font-tabular text-inkSecondary dark:text-darkSecondary">
                            {statusText}
                          </span>
                          {hasMultiCap && !isClosed ? (
                            <span className="h-1 w-14 overflow-hidden rounded-full bg-subtle dark:bg-darkSubtle">
                              <span
                                className="block h-full rounded-full"
                                style={{
                                  width: `${Math.min(100, pct * 100)}%`,
                                  background: heatColor(pct),
                                }}
                              />
                            </span>
                          ) : null}
                          {s.substitute_instructor_id ? (
                            <Badge tone="warn" dot={false}>
                              Sub: {instructorMap.get(s.substitute_instructor_id) ?? "Pengganti"}
                            </Badge>
                          ) : s.instructor_id ? (
                            <Badge tone="neutral" dot={false}>
                              {instructorMap.get(s.instructor_id) ?? s.instructor_name ?? "Coach"}
                            </Badge>
                          ) : null}
                          {(s.min_participants ?? 0) > 0 &&
                          s.cap_booked < (s.min_participants ?? 0) &&
                          s.status === "open" ? (
                            <Badge tone="warn" dot={false}>
                              Kurang Min ({s.cap_booked}/{s.min_participants})
                            </Badge>
                          ) : null}
                        </div>

                        {canEdit && (s.min_participants ?? 0) > 0 && s.status === "open" ? (
                          <div className="mt-2 flex flex-wrap items-center gap-1.5 pl-3.5">
                            <div className="min-w-[130px] flex-1">
                              <FilterDropdown
                                fullWidth
                                hideEmptyOption
                                ariaLabel="Aksi jika kurang minimum"
                                placeholder="Aksi minimum"
                                value={s.min_action ?? "warn"}
                                onChange={(val) =>
                                  updateMinAction.mutate({ slotId: s.id, minAction: val })
                                }
                                options={[
                                  { value: "warn", label: "Peringatan saja" },
                                  { value: "auto_cancel", label: "Auto-cancel" },
                                ]}
                              />
                            </div>
                            <Button
                              size="xs"
                              variant="ghost"
                              disabled={busy}
                              onClick={() => checkMin.mutate(s.id)}
                            >
                              Cek Min
                            </Button>
                          </div>
                        ) : null}

                        {canEdit && (instructorsQ.data ?? []).length > 0 ? (
                          <div className="mt-2 flex flex-wrap items-center gap-1.5 pl-3.5">
                            <div className="min-w-[140px] flex-1">
                              <FilterDropdown
                                fullWidth
                                ariaLabel="Pilih instruktur slot"
                                placeholder="Tanpa instruktur"
                                value={s.instructor_id ?? ""}
                                onChange={(val) =>
                                  assignInstructor.mutate({ slotId: s.id, instructorId: val })
                                }
                                options={(instructorsQ.data ?? [])
                                  .filter((i) => i.is_active !== false)
                                  .map((i) => ({ value: i.id, label: i.name }))}
                              />
                            </div>
                            <Button
                              size="xs"
                              variant="ghost"
                              disabled={busy}
                              onClick={() => {
                                setSubTarget(s);
                                setSubInstructorId(s.substitute_instructor_id ?? "");
                                setSubReason(s.substitute_reason ?? "");
                              }}
                            >
                              Ganti
                            </Button>
                          </div>
                        ) : null}
                      </div>

                      {canEdit ? (
                        <div className="flex shrink-0 items-center gap-1">
                          <Button
                            size="xs"
                            variant={isClosed ? "secondary" : "ghost"}
                            disabled={busy}
                            onClick={() => toggleStatus.mutate(s)}
                          >
                            {isClosed ? "Buka" : "Tutup"}
                          </Button>
                          <ActionIconButton
                            label={
                              s.cap_booked > 0
                                ? "Tidak bisa hapus slot yang sudah dipesan"
                                : "Hapus slot"
                            }
                            icon={<IconTrash size={13} />}
                            tone="danger"
                            disabled={busy || s.cap_booked > 0}
                            onClick={() => setPendingDelete(s)}
                          />
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            )
          ) : null}
        </div>
      </SidePanel>

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Hapus slot ini?"
        description={
          pendingDelete
            ? `Slot ${timeLabel(pendingDelete.start_at)}–${timeLabel(pendingDelete.end_at)} akan dihapus permanen.`
            : undefined
        }
        confirmLabel="Hapus slot"
        cancelLabel="Batal"
        destructive
        busy={removeSlot.isPending}
        onClose={() => setPendingDelete(null)}
        onConfirm={() => pendingDelete && removeSlot.mutate(pendingDelete.id)}
      />

      <Dialog
        open={subTarget !== null}
        onClose={() => setSubTarget(null)}
        title="Ganti instruktur (substitute)"
        description={
          subTarget
            ? `Slot ${timeLabel(subTarget.start_at)}–${timeLabel(subTarget.end_at)}`
            : undefined
        }
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setSubTarget(null)}>
              Batal
            </Button>
            <Button
              size="sm"
              disabled={assignSubstitute.isPending || !subInstructorId}
              loading={assignSubstitute.isPending}
              loadingLabel="Menyimpan"
              onClick={() => assignSubstitute.mutate()}
            >
              Simpan pengganti
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-3">
          <Field label="Instruktur pengganti" required>
            <FilterDropdown
              fullWidth
              hideEmptyOption
              ariaLabel="Pilih instruktur pengganti"
              placeholder="Pilih coach pengganti…"
              value={subInstructorId}
              onChange={setSubInstructorId}
              options={(instructorsQ.data ?? [])
                .filter((i) => i.is_active !== false && i.id !== subTarget?.instructor_id)
                .map((i) => ({ value: i.id, label: i.name }))}
            />
          </Field>
          <Field label="Alasan (opsional)">
            <Input
              value={subReason}
              onChange={(e) => setSubReason(e.target.value)}
              placeholder="Mis. Coach berhalangan / sakit"
            />
          </Field>
        </div>
      </Dialog>
    </div>
  );
}
