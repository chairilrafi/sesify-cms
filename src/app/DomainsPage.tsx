import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import { api } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { Badge } from "@/shared/Badge";
import { Button } from "@/shared/Button";
import { Card } from "@/shared/Card";
import { DataTable } from "@/shared/DataTable";
import { ConfirmDialog } from "@/shared/Dialog";
import { Field, Input } from "@/shared/Input";
import { IconCheck, IconGlobe, IconPlus, IconTrash } from "@/shared/icons";
import { PageHeader } from "@/shared/PageHeader";
import { SidePanel } from "@/shared/SidePanel";
import { useToast } from "@/shared/Toast";

interface Domain {
  id: string;
  domain: string;
  status: "pending" | "active";
  verified_at: string | null;
}

async function fetchDomains(): Promise<Domain[]> {
  const res = await api.get("/api/tenant/v1/domains");
  return (res.data?.items ?? res.data ?? []) as Domain[];
}

export default function DomainsPage() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const query = useQuery({ queryKey: ["domains"], queryFn: fetchDomains });
  const [open, setOpen] = React.useState(false);
  const [domain, setDomain] = React.useState("");
  const [pendingDelete, setPendingDelete] = React.useState<Domain | null>(null);

  const add = useMutation({
    mutationFn: async () => {
      await api.post("/api/tenant/v1/domains", { domain });
    },
    onSuccess: () => {
      toast({
        title: "Domain ditambahkan",
        description: "Status pending sampai DNS terverifikasi.",
      });
      setOpen(false);
      setDomain("");
      void qc.invalidateQueries({ queryKey: ["domains"] });
    },
    onError: () =>
      toast({
        title: "Gagal menambah domain",
        description: "Domain mungkin sudah terdaftar.",
        tone: "danger",
      }),
  });

  const verify = useMutation({
    mutationFn: async (value: string) => {
      await api.post(`/api/tenant/v1/domains/${encodeURIComponent(value)}/verify`);
    },
    onSuccess: () => {
      toast({ title: "Domain terverifikasi" });
      void qc.invalidateQueries({ queryKey: ["domains"] });
    },
    onError: () =>
      toast({
        title: "Verifikasi gagal",
        description: "Pastikan CNAME sudah mengarah ke cname.chairil.net.",
        tone: "danger",
      }),
  });

  const remove = useMutation({
    mutationFn: async (value: string) => {
      await api.delete(`/api/tenant/v1/domains/${encodeURIComponent(value)}`);
    },
    onSuccess: () => {
      toast({ title: "Domain dihapus" });
      setPendingDelete(null);
      void qc.invalidateQueries({ queryKey: ["domains"] });
    },
  });

  const items = query.data ?? [];

  return (
    <div className="animate-page space-y-6">
      <PageHeader
        title="Custom domain"
        description="Arahkan CNAME ke cname.chairil.net lalu verifikasi. Subdomain slug.sesify.id selalu aktif."
        actions={
          <Button size="sm" leadingIcon={<IconPlus size={14} />} onClick={() => setOpen(true)}>
            Tambah domain
          </Button>
        }
      />

      <Card>
        <Card.Header
          title="Domain terdaftar"
          meta={query.isLoading || query.isError ? undefined : `${items.length} domain`}
        />
        <Card.Body className="p-0">
          <DataTable<Domain>
            columns={[
              {
                key: "domain",
                header: "Domain",
                cell: (d) => <span className="font-mono text-xs">{d.domain}</span>,
              },
              {
                key: "status",
                header: "Status",
                cell: (d) =>
                  d.status === "active" ? (
                    <Badge tone="ok">Aktif</Badge>
                  ) : (
                    <Badge tone="warn">Pending</Badge>
                  ),
              },
              {
                key: "verified",
                header: "Terverifikasi",
                cell: (d) => (d.verified_at ? formatDateTime(d.verified_at) : "—"),
              },
            ]}
            rows={items}
            isLoading={query.isLoading}
            error={query.isError}
            errorDetail={query.error}
            onRetry={() => void query.refetch()}
            actions={(d) => [
              {
                label: "Verifikasi domain",
                icon: <IconCheck size={14} />,
                onClick: () => verify.mutate(d.domain),
                disabled: verify.isPending,
                hidden: d.status === "active",
              },
              {
                label: "Hapus domain",
                tone: "danger",
                icon: <IconTrash size={14} />,
                onClick: () => setPendingDelete(d),
              },
            ]}
            empty={{
              icon: <IconGlobe size={16} />,
              title: "Belum ada domain",
              hint: "Tambahkan domain seperti padela.com, lalu verifikasi DNS-nya.",
            }}
          />
        </Card.Body>
      </Card>

      <SidePanel
        open={open}
        onClose={() => setOpen(false)}
        width="w-full sm:w-[440px]"
        title="Tambah domain"
        description="Masukkan domain tanpa http:// dan tanpa path."
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)} disabled={add.isPending}>
              Batal
            </Button>
            <Button
              onClick={() => add.mutate()}
              disabled={add.isPending || domain.trim().length === 0}
              loading={add.isPending}
              loadingLabel="Menyimpan"
            >
              {"Tambah"}
            </Button>
          </>
        }
      >
        <Field label="Domain" required>
          <Input
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            placeholder="padela.com"
            autoFocus
          />
        </Field>
      </SidePanel>

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Hapus domain?"
        description={
          pendingDelete
            ? `${pendingDelete.domain} tidak akan merutekan ke landing tenant lagi.`
            : undefined
        }
        confirmLabel="Hapus"
        destructive
        busy={remove.isPending}
        onConfirm={() => pendingDelete && remove.mutate(pendingDelete.domain)}
        onClose={() => setPendingDelete(null)}
      />
    </div>
  );
}
