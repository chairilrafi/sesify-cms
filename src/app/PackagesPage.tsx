import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import {
  adjustCustomerPackage,
  approvePackagePurchase,
  type CustomerPackage,
  createPackage,
  deletePackage,
  fetchCustomerPackages,
  fetchPackagePurchases,
  fetchPackages,
  type Package,
  type PackageInput,
  type PackagePurchase,
  type PackagePurchaseStatus,
  rejectPackagePurchase,
  sellPackage,
  updatePackage,
} from "@/features/membership/service";
import { formatDate, formatDateTime, formatIDR } from "@/lib/format";
import { Badge, type BadgeTone } from "@/shared/Badge";
import { Button } from "@/shared/Button";
import { Card } from "@/shared/Card";
import { ConfirmDialog, Dialog } from "@/shared/Dialog";
import { ActionIconButton, HoverActions } from "@/shared/HoverActions";
import { Field, Input, Select, Textarea } from "@/shared/Input";
import {
  IconCheck,
  IconClose,
  IconEdit,
  IconEye,
  IconPackage,
  IconPlus,
  IconSliders,
  IconTrash,
} from "@/shared/icons";
import { ListToolbar } from "@/shared/ListToolbar";
import { PageHeader } from "@/shared/PageHeader";
import { SegmentedControl } from "@/shared/SegmentedControl";
import { EmptyState, ErrorState, LoadingState } from "@/shared/States";
import { Table, TableEmpty, Td, Tr } from "@/shared/Table";
import { Tabs } from "@/shared/Tabs";
import { useToast } from "@/shared/Toast";

const CP_TONE: Record<CustomerPackage["status"], BadgeTone> = {
  active: "ok",
  used: "neutral",
  expired: "danger",
};

const CP_LABEL: Record<CustomerPackage["status"], string> = {
  active: "Aktif",
  used: "Habis",
  expired: "Kedaluwarsa",
};

const PURCHASE_TONE: Record<PackagePurchaseStatus, BadgeTone> = {
  pending_proof: "neutral",
  pending_review: "warn",
  approved: "ok",
  rejected: "danger",
  cancelled: "neutral",
};

const PURCHASE_LABEL: Record<PackagePurchaseStatus, string> = {
  pending_proof: "Menunggu Bukti",
  pending_review: "Menunggu Verifikasi",
  approved: "Disetujui",
  rejected: "Ditolak",
  cancelled: "Dibatalkan",
};

const emptyForm: PackageInput = {
  name: "",
  description: "",
  credit_total: 10,
  price: 0,
  valid_days: 90,
  is_active: true,
  tier_label: "",
  is_popular: false,
  perks: [],
};

export default function PackagesPage() {
  const [tab, setTab] = React.useState("catalog");
  const pendingQuery = useQuery({
    queryKey: ["package-purchases", "pending_review"],
    queryFn: () => fetchPackagePurchases("pending_review"),
  });
  const pendingCount = pendingQuery.data?.length ?? 0;
  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Paket & membership"
        description="Jual paket kredit sesi. Kredit otomatis terpakai saat member booking lewat WA."
      />
      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { value: "catalog", label: "Katalog paket", content: <CatalogTab /> },
          { value: "members", label: "Member", content: <MembersTab /> },
          {
            value: "purchases",
            label: (
              <span className="inline-flex items-center gap-1.5">
                Pembelian Online
                {pendingCount > 0 ? (
                  <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[var(--status-warn-bg)] px-1 font-tabular text-[10px] font-semibold text-[var(--status-warn-fg)]">
                    {pendingCount}
                  </span>
                ) : null}
              </span>
            ),
            content: <PurchasesTab />,
          },
        ]}
      />
    </div>
  );
}

/* ------------------------------- Catalog --------------------------------- */

function CatalogTab() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const query = useQuery({ queryKey: ["packages"], queryFn: fetchPackages });
  const [open, setOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Package | null>(null);
  const [form, setForm] = React.useState<PackageInput>(emptyForm);
  const [pendingDelete, setPendingDelete] = React.useState<Package | null>(null);

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setOpen(true);
  }
  function openEdit(p: Package) {
    setEditing(p);
    setForm({
      name: p.name,
      description: p.description ?? "",
      credit_total: p.credit_total,
      price: p.price,
      valid_days: p.valid_days,
      is_active: p.is_active,
      tier_label: p.tier_label ?? "",
      is_popular: p.is_popular,
      perks: p.perks ?? [],
    });
    setOpen(true);
  }

  const save = useMutation({
    mutationFn: async () => {
      const payload: PackageInput = {
        ...form,
        description: form.description?.trim() || null,
        tier_label: form.tier_label?.trim() || null,
        perks: (form.perks ?? []).map((x) => x.trim()).filter(Boolean),
      };
      if (editing) return updatePackage(editing.id, payload);
      return createPackage(payload);
    },
    onSuccess: () => {
      toast({ title: editing ? "Paket diperbarui" : "Paket dibuat" });
      setOpen(false);
      void qc.invalidateQueries({ queryKey: ["packages"] });
    },
    onError: () => toast({ title: "Gagal menyimpan paket", tone: "danger" }),
  });

  const remove = useMutation({
    mutationFn: (id: string) => deletePackage(id),
    onSuccess: () => {
      toast({ title: "Paket dihapus" });
      setPendingDelete(null);
      void qc.invalidateQueries({ queryKey: ["packages"] });
    },
  });

  const items = query.data ?? [];

  return (
    <>
      <Card>
        <Card.Header
          title="Katalog paket"
          meta={`${items.length} paket`}
          action={
            <Button size="sm" leadingIcon={<IconPlus size={14} />} onClick={openCreate}>
              Tambah paket
            </Button>
          }
        />
        <Card.Body className="p-0">
          {query.isError ? (
            <ErrorState className="m-3.5" onRetry={() => void query.refetch()} />
          ) : query.isLoading ? (
            <LoadingState className="p-3.5" rows={3} />
          ) : items.length === 0 ? (
            <EmptyState
              className="m-3.5"
              icon={<IconPackage size={16} />}
              title="Belum ada paket"
              hint="Contoh: Paket 10 sesi Rp1.800.000 berlaku 90 hari."
            />
          ) : (
            <Table
              head={["Nama", "Kredit", "Harga", "Masa berlaku", "Status", "Aksi"]}
              align={["left", "left", "left", "left", "left", "right"]}
            >
              {items.map((p) => (
                <Tr key={p.id}>
                  <Td>
                    <div className="flex flex-col">
                      <span>{p.name}</span>
                      {p.description ? (
                        <span className="text-[12px] text-inkSecondary dark:text-darkSecondary">
                          {p.description}
                        </span>
                      ) : null}
                    </div>
                  </Td>
                  <Td>{p.credit_total} sesi</Td>
                  <Td>{formatIDR(p.price)}</Td>
                  <Td>{p.valid_days} hari</Td>
                  <Td>{p.is_active ? <Badge tone="ok">Aktif</Badge> : <Badge>Nonaktif</Badge>}</Td>
                  <Td align="right">
                    <HoverActions className="justify-end">
                      <ActionIconButton
                        label="Ubah"
                        icon={<IconEdit size={14} />}
                        onClick={() => openEdit(p)}
                      />
                      <ActionIconButton
                        label="Hapus"
                        tone="danger"
                        icon={<IconTrash size={14} />}
                        onClick={() => setPendingDelete(p)}
                      />
                    </HoverActions>
                  </Td>
                </Tr>
              ))}
              {items.length === 0 ? <TableEmpty>Belum ada paket.</TableEmpty> : null}
            </Table>
          )}
        </Card.Body>
      </Card>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? "Ubah paket" : "Paket baru"}
        size="md"
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)} disabled={save.isPending}>
              Batal
            </Button>
            <Button
              onClick={() => save.mutate()}
              disabled={save.isPending || !form.name || form.credit_total < 1}
            >
              {save.isPending ? "Menyimpan…" : "Simpan"}
            </Button>
          </>
        }
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Field label="Nama" required>
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Paket 10 Sesi"
              />
            </Field>
          </div>
          <Field label="Jumlah kredit (sesi)" required>
            <Input
              type="number"
              min={1}
              value={String(form.credit_total)}
              onChange={(e) => setForm({ ...form, credit_total: Number(e.target.value) })}
            />
          </Field>
          <Field label="Harga (Rp)">
            <Input
              type="number"
              min={0}
              value={String(form.price)}
              onChange={(e) => setForm({ ...form, price: Number(e.target.value) })}
            />
          </Field>
          <Field label="Masa berlaku (hari)" required>
            <Input
              type="number"
              min={1}
              value={String(form.valid_days)}
              onChange={(e) => setForm({ ...form, valid_days: Number(e.target.value) })}
            />
          </Field>
          <div className="sm:col-span-2">
            <Field label="Deskripsi">
              <Textarea
                value={form.description ?? ""}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="10 sesi padel, berlaku 3 bulan."
              />
            </Field>
          </div>
          <Field label="Label tier (opsional)">
            <Input
              value={form.tier_label ?? ""}
              onChange={(e) => setForm({ ...form, tier_label: e.target.value })}
              placeholder="Populer · Member"
            />
          </Field>
          <div className="flex items-end pb-1">
            <label className="inline-flex cursor-pointer items-center gap-2 text-[13px] text-inkPrimary dark:text-darkInk">
              <input
                type="checkbox"
                checked={Boolean(form.is_popular)}
                onChange={(e) => setForm({ ...form, is_popular: e.target.checked })}
                className="h-3.5 w-3.5 cursor-pointer accent-inkPrimary dark:accent-limeAccent"
              />
              Tandai populer
            </label>
          </div>
          <div className="sm:col-span-2">
            <Field label="Keunggulan paket (opsional)" hint="Satu poin per baris.">
              <Textarea
                value={(form.perks ?? []).join("\n")}
                onChange={(e) =>
                  setForm({ ...form, perks: e.target.value.split("\n").map((x) => x.trim()) })
                }
                placeholder={"Gratis booking ulang\nPrioritas jadwal prime"}
              />
            </Field>
          </div>
        </div>
      </Dialog>

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Hapus paket?"
        description={pendingDelete ? `${pendingDelete.name} tidak bisa dijual lagi.` : undefined}
        confirmLabel="Hapus"
        destructive
        busy={remove.isPending}
        onConfirm={() => pendingDelete && remove.mutate(pendingDelete.id)}
        onClose={() => setPendingDelete(null)}
      />
    </>
  );
}

/* -------------------------------- Members -------------------------------- */

type MemberFilter = "active" | "used" | "expired" | "semua";

function MembersTab() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [filter, setFilter] = React.useState<MemberFilter>("active");
  const query = useQuery({
    queryKey: ["customer-packages", filter],
    queryFn: () => fetchCustomerPackages(filter),
  });
  const packagesQuery = useQuery({ queryKey: ["packages"], queryFn: fetchPackages });

  const [sellOpen, setSellOpen] = React.useState(false);
  const [sellForm, setSellForm] = React.useState({
    package_id: "",
    name: "",
    wa: "",
    email: "",
    note: "",
  });
  const [adjusting, setAdjusting] = React.useState<CustomerPackage | null>(null);
  const [delta, setDelta] = React.useState("1");
  const [adjustNote, setAdjustNote] = React.useState("");

  const sell = useMutation({
    mutationFn: () =>
      sellPackage({
        package_id: sellForm.package_id,
        name: sellForm.name.trim() || undefined,
        wa: sellForm.wa.trim(),
        email: sellForm.email.trim() || undefined,
        note: sellForm.note.trim() || null,
      }),
    onSuccess: () => {
      toast({ title: "Paket terjual", description: "Kredit member langsung aktif." });
      setSellOpen(false);
      setSellForm({ package_id: "", name: "", wa: "", email: "", note: "" });
      void qc.invalidateQueries({ queryKey: ["customer-packages"] });
    },
    onError: () => toast({ title: "Gagal menjual paket", tone: "danger" }),
  });

  const adjust = useMutation({
    mutationFn: () =>
      adjustCustomerPackage(adjusting?.id ?? "", Number(delta), adjustNote || undefined),
    onSuccess: () => {
      toast({ title: "Kredit disesuaikan" });
      setAdjusting(null);
      setDelta("1");
      setAdjustNote("");
      void qc.invalidateQueries({ queryKey: ["customer-packages"] });
    },
    onError: () => toast({ title: "Gagal menyesuaikan kredit", tone: "danger" }),
  });

  const items = query.data ?? [];
  const packages = packagesQuery.data ?? [];

  return (
    <>
      <ListToolbar
        filters={
          <SegmentedControl
            ariaLabel="Filter status member"
            value={filter}
            onChange={setFilter}
            options={[
              { value: "active", label: "Aktif" },
              { value: "used", label: "Habis" },
              { value: "expired", label: "Kedaluwarsa" },
              { value: "semua", label: "Semua" },
            ]}
          />
        }
        actions={
          <Button
            size="sm"
            leadingIcon={<IconPlus size={14} />}
            onClick={() => {
              setSellForm({
                package_id: packages[0]?.id ?? "",
                name: "",
                wa: "",
                email: "",
                note: "",
              });
              setSellOpen(true);
            }}
            disabled={packages.length === 0}
          >
            Jual paket
          </Button>
        }
      />
      <Card>
        <Card.Header title="Member & kredit" meta={`${items.length} paket aktif`} />
        <Card.Body className="p-0">
          {query.isError ? (
            <ErrorState className="m-3.5" onRetry={() => void query.refetch()} />
          ) : query.isLoading ? (
            <LoadingState className="p-3.5" rows={4} />
          ) : items.length === 0 ? (
            <EmptyState
              className="m-3.5"
              icon={<IconPackage size={16} />}
              title="Belum ada member"
              hint="Jual paket ke pelanggan untuk mulai melacak kredit sesi."
            />
          ) : (
            <Table
              head={["Pelanggan", "Paket", "Sisa kredit", "Kedaluwarsa", "Status", "Aksi"]}
              align={["left", "left", "left", "left", "left", "right"]}
            >
              {items.map((c) => (
                <Tr key={c.id}>
                  <Td>{c.buyer_name ?? "—"}</Td>
                  <Td>{c.package_name ?? "—"}</Td>
                  <Td>
                    {c.credit_sisa}
                    {c.credit_total !== null ? ` / ${c.credit_total}` : ""} sesi
                  </Td>
                  <Td>{c.expired_at ? formatDate(c.expired_at) : "—"}</Td>
                  <Td>
                    <Badge tone={CP_TONE[c.status]}>{CP_LABEL[c.status]}</Badge>
                  </Td>
                  <Td align="right">
                    <HoverActions className="justify-end">
                      <ActionIconButton
                        label="Sesuaikan kredit"
                        icon={<IconSliders size={14} />}
                        onClick={() => {
                          setAdjusting(c);
                          setDelta("1");
                          setAdjustNote("");
                        }}
                      />
                    </HoverActions>
                  </Td>
                </Tr>
              ))}
              {items.length === 0 ? <TableEmpty>Belum ada member.</TableEmpty> : null}
            </Table>
          )}
        </Card.Body>
      </Card>

      <Dialog
        open={sellOpen}
        onClose={() => setSellOpen(false)}
        title="Jual paket"
        description="Kredit langsung ditambahkan ke member."
        footer={
          <>
            <Button variant="ghost" onClick={() => setSellOpen(false)} disabled={sell.isPending}>
              Batal
            </Button>
            <Button
              onClick={() => sell.mutate()}
              disabled={sell.isPending || !sellForm.package_id || !sellForm.wa.trim()}
            >
              {sell.isPending ? "Memproses…" : "Jual"}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          <Field label="Paket" required>
            <Select
              className="w-full"
              value={sellForm.package_id}
              onChange={(v) => setSellForm({ ...sellForm, package_id: v })}
              placeholder="Pilih paket…"
              options={packages.map((p) => ({
                value: p.id,
                label: `${p.name} · ${p.credit_total} sesi · ${formatIDR(p.price)}`,
              }))}
            />
          </Field>
          <Field label="Nama pelanggan">
            <Input
              value={sellForm.name}
              onChange={(e) => setSellForm({ ...sellForm, name: e.target.value })}
              placeholder="Rizky Pratama"
            />
          </Field>
          <Field label="Nomor WhatsApp" required hint="Dipakai untuk mencocokkan saat booking.">
            <Input
              inputMode="tel"
              value={sellForm.wa}
              onChange={(e) => setSellForm({ ...sellForm, wa: e.target.value })}
              placeholder="0812xxxxxxx"
            />
          </Field>
          <Field label="Email member" hint="Opsional, untuk menghubungkan akun portal customer.">
            <Input
              type="email"
              value={sellForm.email}
              onChange={(e) => setSellForm({ ...sellForm, email: e.target.value })}
              placeholder="nama@email.com"
            />
          </Field>
          <Field label="Catatan">
            <Textarea
              value={sellForm.note}
              onChange={(e) => setSellForm({ ...sellForm, note: e.target.value })}
              placeholder="Bayar via transfer."
            />
          </Field>
        </div>
      </Dialog>

      <Dialog
        open={adjusting !== null}
        onClose={() => setAdjusting(null)}
        title="Sesuaikan kredit"
        description={
          adjusting
            ? `${adjusting.buyer_name ?? "Member"} · sisa ${adjusting.credit_sisa}`
            : undefined
        }
        footer={
          <>
            <Button variant="ghost" onClick={() => setAdjusting(null)} disabled={adjust.isPending}>
              Batal
            </Button>
            <Button
              onClick={() => adjust.mutate()}
              disabled={adjust.isPending || Number(delta) === 0}
            >
              {adjust.isPending ? "Memproses…" : "Simpan"}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          <Field label="Perubahan" hint="Angka negatif mengurangi kredit.">
            <Input type="number" value={delta} onChange={(e) => setDelta(e.target.value)} />
          </Field>
          <Field label="Catatan">
            <Textarea
              value={adjustNote}
              onChange={(e) => setAdjustNote(e.target.value)}
              placeholder="Kompensasi sesi batal."
            />
          </Field>
        </div>
      </Dialog>
    </>
  );
}

/* ------------------------- Pembelian online ------------------------- */

type PurchaseFilter = "semua" | PackagePurchaseStatus;

function PurchasesTab() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [filter, setFilter] = React.useState<PurchaseFilter>("semua");
  const query = useQuery({
    queryKey: ["package-purchases", filter],
    queryFn: () => fetchPackagePurchases(filter),
  });
  const [reviewing, setReviewing] = React.useState<PackagePurchase | null>(null);
  const [rejecting, setRejecting] = React.useState<PackagePurchase | null>(null);
  const [rejectNote, setRejectNote] = React.useState("");

  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ["package-purchases"] });
    void qc.invalidateQueries({ queryKey: ["customer-packages"] });
  };

  const approve = useMutation({
    mutationFn: (id: string) => approvePackagePurchase(id),
    onSuccess: () => {
      toast({
        title: "Pembelian disetujui",
        description: "Kredit member langsung aktif.",
        tone: "ok",
      });
      setReviewing(null);
      invalidate();
    },
    onError: () => toast({ title: "Gagal menyetujui pembelian", tone: "danger" }),
  });

  const reject = useMutation({
    mutationFn: (vars: { id: string; note: string }) => rejectPackagePurchase(vars.id, vars.note),
    onSuccess: () => {
      toast({ title: "Pembelian ditolak" });
      setRejecting(null);
      setRejectNote("");
      invalidate();
    },
    onError: () => toast({ title: "Gagal menolak pembelian", tone: "danger" }),
  });

  const items = query.data ?? [];
  const canReview = (s: PackagePurchaseStatus) => s === "pending_review" || s === "pending_proof";

  return (
    <>
      <ListToolbar
        filters={
          <SegmentedControl
            ariaLabel="Filter status pembelian"
            value={filter}
            onChange={setFilter}
            options={[
              { value: "semua", label: "Semua" },
              { value: "pending_review", label: "Menunggu Verifikasi" },
              { value: "pending_proof", label: "Menunggu Bukti" },
              { value: "approved", label: "Disetujui" },
              { value: "rejected", label: "Ditolak" },
            ]}
          />
        }
      />
      <Card>
        <Card.Header title="Pembelian paket online" meta={`${items.length} pembelian`} />
        <Card.Body className="p-0">
          {query.isError ? (
            <ErrorState className="m-3.5" onRetry={() => void query.refetch()} />
          ) : query.isLoading ? (
            <LoadingState className="p-3.5" rows={4} />
          ) : items.length === 0 ? (
            <EmptyState
              className="m-3.5"
              icon={<IconPackage size={16} />}
              title="Belum ada pembelian online"
              hint="Pembelian paket dari halaman publik venue akan muncul di sini untuk diverifikasi."
            />
          ) : (
            <Table
              head={["Pembeli", "Paket", "Nominal", "Bukti Bayar", "Status", "Aksi"]}
              align={["left", "left", "left", "left", "left", "right"]}
            >
              {items.map((p) => (
                <Tr key={p.id}>
                  <Td>
                    <div className="flex flex-col">
                      <span className="font-medium text-inkPrimary dark:text-darkInk">
                        {p.buyer_name || "—"}
                      </span>
                      <span className="font-tabular text-[12px] text-inkSecondary dark:text-darkSecondary">
                        {p.buyer_wa || "—"}
                      </span>
                      {p.buyer_email ? (
                        <span className="text-[12px] text-inkSecondary dark:text-darkSecondary">
                          {p.buyer_email}
                        </span>
                      ) : null}
                    </div>
                  </Td>
                  <Td>
                    <div className="flex flex-col">
                      <span>{p.package_name}</span>
                      <span className="text-[12px] text-inkSecondary dark:text-darkSecondary">
                        {p.credit_total} kredit · {p.valid_days} hari
                      </span>
                    </div>
                  </Td>
                  <Td>{formatIDR(p.amount)}</Td>
                  <Td>
                    {p.proof_image_url ? (
                      <button
                        type="button"
                        onClick={() => setReviewing(p)}
                        className="inline-flex items-center gap-1.5 text-[13px] font-medium text-tealAccent hover:underline"
                      >
                        <IconEye size={13} />
                        Lihat bukti
                      </button>
                    ) : (
                      <span className="text-inkSecondary dark:text-darkSecondary">
                        Belum diunggah
                      </span>
                    )}
                  </Td>
                  <Td>
                    <div className="flex flex-col gap-1">
                      <Badge tone={PURCHASE_TONE[p.status]}>{PURCHASE_LABEL[p.status]}</Badge>
                      {p.review_note ? (
                        <span className="text-[12px] text-inkSecondary dark:text-darkSecondary">
                          {p.review_note}
                        </span>
                      ) : null}
                    </div>
                  </Td>
                  <Td align="right">
                    <HoverActions className="justify-end">
                      <ActionIconButton
                        label="Lihat bukti"
                        icon={<IconEye size={14} />}
                        onClick={() => setReviewing(p)}
                      />
                      {canReview(p.status) ? (
                        <>
                          <ActionIconButton
                            label="Setujui"
                            icon={<IconCheck size={14} />}
                            onClick={() => approve.mutate(p.id)}
                            disabled={approve.isPending}
                          />
                          <ActionIconButton
                            label="Tolak"
                            tone="danger"
                            icon={<IconClose size={14} />}
                            onClick={() => {
                              setRejectNote("");
                              setRejecting(p);
                            }}
                            disabled={reject.isPending}
                          />
                        </>
                      ) : null}
                    </HoverActions>
                  </Td>
                </Tr>
              ))}
              {items.length === 0 ? <TableEmpty>Belum ada pembelian.</TableEmpty> : null}
            </Table>
          )}
        </Card.Body>
      </Card>

      <Dialog
        open={reviewing !== null}
        onClose={() => setReviewing(null)}
        title="Bukti pembayaran paket"
        description={
          reviewing
            ? `${reviewing.buyer_name} · ${reviewing.package_name} · ${formatIDR(reviewing.amount)}`
            : undefined
        }
        size="md"
        footer={
          reviewing && canReview(reviewing.status) ? (
            <>
              <Button variant="ghost" onClick={() => setReviewing(null)}>
                Tutup
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  setRejectNote("");
                  setRejecting(reviewing);
                  setReviewing(null);
                }}
              >
                Tolak
              </Button>
              <Button onClick={() => approve.mutate(reviewing.id)} disabled={approve.isPending}>
                {approve.isPending ? "Memproses…" : "Setujui & terbitkan kredit"}
              </Button>
            </>
          ) : (
            <Button variant="ghost" onClick={() => setReviewing(null)}>
              Tutup
            </Button>
          )
        }
      >
        {reviewing ? (
          <div className="flex flex-col gap-3 text-[13px]">
            <div className="flex items-center justify-between">
              <span className="text-inkSecondary dark:text-darkSecondary">Pembeli</span>
              <span className="text-right">
                {reviewing.buyer_name}
                {reviewing.buyer_email ? ` · ${reviewing.buyer_email}` : ""}
              </span>
            </div>
            {reviewing.sender_name || reviewing.sender_bank ? (
              <div className="flex items-center justify-between">
                <span className="text-inkSecondary dark:text-darkSecondary">Pengirim</span>
                <span className="text-right">
                  {[reviewing.sender_name, reviewing.sender_bank].filter(Boolean).join(" · ")}
                </span>
              </div>
            ) : null}
            <div className="flex items-center justify-between">
              <span className="text-inkSecondary dark:text-darkSecondary">Dibuat</span>
              <span>{formatDateTime(reviewing.created_at)}</span>
            </div>
            {reviewing.proof_image_url ? (
              <a
                href={reviewing.proof_image_url}
                target="_blank"
                rel="noreferrer"
                className="relative block overflow-hidden rounded-[14px] border border-hairline dark:border-darkHairline"
              >
                <img
                  src={reviewing.proof_image_url}
                  alt="Bukti pembayaran paket"
                  className="max-h-[420px] w-full object-contain"
                />
              </a>
            ) : (
              <p className="rounded-[14px] border border-hairline dark:border-darkHairline bg-subtle dark:bg-darkSubtle p-3 text-xs text-inkSecondary dark:text-darkSecondary">
                Pembeli belum mengunggah bukti bayar.
              </p>
            )}
            {reviewing.review_note ? (
              <p className="text-xs text-[var(--status-danger-fg)]">{reviewing.review_note}</p>
            ) : null}
          </div>
        ) : null}
      </Dialog>

      <Dialog
        open={rejecting !== null}
        onClose={() => setRejecting(null)}
        title="Tolak pembelian paket"
        description={
          rejecting
            ? `${rejecting.buyer_name} · ${rejecting.package_name} · ${formatIDR(rejecting.amount)}`
            : undefined
        }
        footer={
          <>
            <Button variant="ghost" onClick={() => setRejecting(null)} disabled={reject.isPending}>
              Batal
            </Button>
            <Button
              variant="danger"
              onClick={() =>
                rejecting && reject.mutate({ id: rejecting.id, note: rejectNote.trim() })
              }
              disabled={reject.isPending || !rejectNote.trim()}
            >
              {reject.isPending ? "Memproses…" : "Tolak"}
            </Button>
          </>
        }
      >
        <Field label="Alasan penolakan" required hint="Maks 500 karakter.">
          <Textarea
            value={rejectNote}
            onChange={(e) => setRejectNote(e.target.value)}
            maxLength={500}
            placeholder="Bukti transfer tidak valid / nominal tidak sesuai."
            autoFocus
          />
        </Field>
      </Dialog>
    </>
  );
}
