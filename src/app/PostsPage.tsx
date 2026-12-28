import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import { apiErrorMessage } from "@/features/content/service";
import { api } from "@/lib/api";
import { Badge } from "@/shared/Badge";
import { Button } from "@/shared/Button";
import { Card } from "@/shared/Card";
import { FilterDropdown } from "@/shared/FilterDropdown";
import { ImageField } from "@/shared/ImageDropzone";
import { Field, Input, Textarea } from "@/shared/Input";
import { IconBook, IconEdit, IconPlus, IconTrash } from "@/shared/icons";
import { PageHeader } from "@/shared/PageHeader";
import { SidePanel } from "@/shared/SidePanel";
import { EmptyState, ErrorState, LoadingState } from "@/shared/States";
import { useToast } from "@/shared/Toast";

export interface PostRecord {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  content_md: string;
  cover_url: string;
  status: "draft" | "published";
  published_at?: string;
  created_at: string;
}

interface PostForm {
  slug: string;
  title: string;
  excerpt: string;
  content_md: string;
  cover_url: string;
  status: "draft" | "published";
}

const EMPTY_FORM: PostForm = {
  slug: "",
  title: "",
  excerpt: "",
  content_md: "",
  cover_url: "",
  status: "draft",
};

function slugify(s: string): string {
  return s
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function PostsView({ scope }: { scope: "tenant" | "console" }) {
  const basePath = scope === "console" ? "/api/console/v1/posts" : "/api/tenant/v1/posts";
  const queryKey = ["posts", scope];
  const qc = useQueryClient();
  const { toast } = useToast();

  const [panelOpen, setPanelOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<PostRecord | null>(null);
  const [form, setForm] = React.useState<PostForm>(EMPTY_FORM);

  const query = useQuery({
    queryKey,
    queryFn: async () => {
      const res = await api.get(basePath);
      const data = res.data as { items?: PostRecord[] } | PostRecord[] | null;
      return Array.isArray(data) ? data : (data?.items ?? []);
    },
  });

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setPanelOpen(true);
  }

  function openEdit(item: PostRecord) {
    setEditing(item);
    setForm({
      slug: item.slug,
      title: item.title,
      excerpt: item.excerpt,
      content_md: item.content_md,
      cover_url: item.cover_url,
      status: item.status,
    });
    setPanelOpen(true);
  }

  const save = useMutation({
    mutationFn: async () => {
      const payload = { ...form, slug: form.slug.trim() || slugify(form.title) };
      if (editing) return api.put(`${basePath}/${editing.id}`, payload);
      return api.post(basePath, payload);
    },
    onSuccess: () => {
      toast({ title: editing ? "Artikel diperbarui" : "Artikel ditambahkan" });
      setPanelOpen(false);
      void qc.invalidateQueries({ queryKey });
    },
    onError: (err) => {
      toast({
        title: "Gagal menyimpan artikel",
        description: apiErrorMessage(err, "Periksa judul dan slug artikel."),
        tone: "danger",
      });
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`${basePath}/${id}`),
    onSuccess: () => {
      toast({ title: "Artikel dihapus" });
      setPanelOpen(false);
      void qc.invalidateQueries({ queryKey });
    },
    onError: (err) => {
      toast({
        title: "Gagal menghapus artikel",
        description: apiErrorMessage(err, "Coba lagi."),
        tone: "danger",
      });
    },
  });

  const items = query.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title={scope === "console" ? "Blog Sesify" : "Blog & Artikel"}
        description={
          scope === "console"
            ? "Kelola artikel SEO untuk website utama Sesify."
            : "Tulis tips, promo, atau berita yang tampil di website direct booking."
        }
        actions={
          <Button type="button" onClick={openCreate}>
            <IconPlus className="h-4 w-4" />
            Tulis Artikel
          </Button>
        }
      />

      {query.isLoading ? (
        <LoadingState rows={4} />
      ) : query.isError ? (
        <ErrorState
          title="Gagal memuat artikel"
          hint={apiErrorMessage(query.error, "Coba muat ulang.")}
          onRetry={() => void query.refetch()}
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<IconBook />}
          title="Belum ada artikel"
          hint="Mulai buat artikel pertama untuk menarik trafik organik."
          action={
            <Button type="button" onClick={openCreate}>
              Tulis Artikel
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {items.map((item) => (
            <Card key={item.id} className="flex flex-col justify-between gap-4 p-4">
              <div className="space-y-3">
                {item.cover_url && (
                  <img
                    src={item.cover_url}
                    alt={item.title}
                    className="h-36 w-full rounded-xl object-cover"
                  />
                )}
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-bold text-ink">{item.title}</h3>
                  <Badge tone={item.status === "published" ? "ok" : "neutral"}>
                    {item.status === "published" ? "Tayang" : "Draft"}
                  </Badge>
                </div>
                <p className="text-xs font-mono text-ink-muted">/{item.slug}</p>
                {item.excerpt && <p className="text-xs text-ink-muted">{item.excerpt}</p>}
              </div>
              <Button
                type="button"
                variant="secondary"
                className="w-full"
                onClick={() => openEdit(item)}
              >
                <IconEdit className="h-4 w-4" />
                Edit Artikel
              </Button>
            </Card>
          ))}
        </div>
      )}

      <SidePanel
        open={panelOpen}
        onClose={() => setPanelOpen(false)}
        title={editing ? "Edit Artikel" : "Tulis Artikel"}
        footer={
          <div className="flex w-full items-center justify-between gap-2">
            <div>
              {editing && (
                <Button
                  type="button"
                  variant="danger"
                  disabled={remove.isPending}
                  onClick={() => remove.mutate(editing.id)}
                >
                  <IconTrash className="h-4 w-4" />
                  Hapus
                </Button>
              )}
            </div>
            <div className="flex gap-2">
              <Button type="button" variant="ghost" onClick={() => setPanelOpen(false)}>
                Batal
              </Button>
              <Button
                type="button"
                disabled={save.isPending || !form.title.trim()}
                onClick={() => save.mutate()}
              >
                {save.isPending ? "Menyimpan…" : "Simpan"}
              </Button>
            </div>
          </div>
        }
      >
        <div className="space-y-4">
          <ImageField
            label="Cover artikel"
            hint="PNG/JPG/WebP maks 8 MB"
            value={form.cover_url}
            alt={form.title || "Cover artikel"}
            folder="blog"
            onChange={(cover_url) => setForm((f) => ({ ...f, cover_url }))}
          />
          <Field label="Judul">
            <Input
              value={form.title}
              placeholder="5 Tips Bermain Padel untuk Pemula"
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Slug URL" hint="Otomatis dari judul bila kosong.">
              <Input
                value={form.slug}
                placeholder="tips-padel-pemula"
                onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value }))}
              />
            </Field>
            <Field label="Status">
              <FilterDropdown
                fullWidth
                hideEmptyOption
                value={form.status}
                onChange={(value) =>
                  setForm((f) => ({ ...f, status: value as "draft" | "published" }))
                }
                placeholder="Pilih status"
                options={[
                  { value: "draft", label: "Draft" },
                  { value: "published", label: "Tayang" },
                ]}
              />
            </Field>
          </div>
          <Field label="Ringkasan (excerpt)">
            <Textarea
              rows={2}
              value={form.excerpt}
              onChange={(e) => setForm((f) => ({ ...f, excerpt: e.target.value }))}
            />
          </Field>
          <Field label="Isi artikel (Markdown)">
            <Textarea
              rows={8}
              value={form.content_md}
              onChange={(e) => setForm((f) => ({ ...f, content_md: e.target.value }))}
            />
          </Field>
        </div>
      </SidePanel>
    </div>
  );
}

export function TenantPostsPage() {
  return <PostsView scope="tenant" />;
}

export function ConsolePostsPage() {
  return <PostsView scope="console" />;
}
