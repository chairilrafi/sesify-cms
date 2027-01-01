import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useParams } from "@tanstack/react-router";
import * as React from "react";
import { apiErrorMessage } from "@/features/content/service";
import { api } from "@/lib/api";
import { Badge } from "@/shared/Badge";
import { Button } from "@/shared/Button";
import { Card } from "@/shared/Card";
import { ConfirmDialog } from "@/shared/Dialog";
import { ImageField } from "@/shared/ImageDropzone";
import { Field, Input, Textarea } from "@/shared/Input";
import { IconClose, IconEye, IconTrash } from "@/shared/icons";
import { MarkdownEditor, MarkdownPreview } from "@/shared/MarkdownEditor";
import { PageHeader } from "@/shared/PageHeader";
import { SegmentedControl } from "@/shared/SegmentedControl";
import { EmptyState, ErrorState, LoadingState } from "@/shared/States";
import { useToast } from "@/shared/Toast";
import type { PostRecord } from "./PostsPage";

type PostStatus = "draft" | "published";
type PreviewViewport = "desktop" | "mobile";

function slugify(s: string): string {
  return s
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function PostFormView({ scope }: { scope: "tenant" | "console" }) {
  const { id } = useParams({ strict: false }) as { id?: string };
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { toast } = useToast();

  const basePath = scope === "console" ? "/api/console/v1/posts" : "/api/tenant/v1/posts";
  const listPath = scope === "console" ? "/console/posts" : "/posts";
  const queryKey = ["posts", scope];

  const listQ = useQuery({
    queryKey,
    queryFn: async () => {
      const res = await api.get(basePath);
      const data = res.data as { items?: PostRecord[] } | PostRecord[] | null;
      return Array.isArray(data) ? data : (data?.items ?? []);
    },
    enabled: isEdit,
  });

  const post = id ? listQ.data?.find((p) => p.id === id) : undefined;

  const [title, setTitle] = React.useState("");
  const [slug, setSlug] = React.useState("");
  const [excerpt, setExcerpt] = React.useState("");
  const [contentMd, setContentMd] = React.useState("");
  const [coverUrl, setCoverUrl] = React.useState("");
  const [status, setStatus] = React.useState<PostStatus>("draft");
  const [previewOpen, setPreviewOpen] = React.useState(false);
  const [previewViewport, setPreviewViewport] = React.useState<PreviewViewport>("desktop");
  const [confirmDelete, setConfirmDelete] = React.useState(false);
  const initializedFor = React.useRef<string | null>(null);

  React.useEffect(() => {
    if (!post || initializedFor.current === post.id) return;
    initializedFor.current = post.id;
    setTitle(post.title);
    setSlug(post.slug);
    setExcerpt(post.excerpt);
    setContentMd(post.content_md);
    setCoverUrl(post.cover_url);
    setStatus(post.status);
  }, [post]);

  const save = useMutation({
    mutationFn: async () => {
      const payload = {
        title: title.trim(),
        slug: slug.trim() || slugify(title),
        excerpt: excerpt.trim(),
        content_md: contentMd,
        cover_url: coverUrl.trim(),
        status,
      };
      if (isEdit && id) return api.put(`${basePath}/${id}`, payload);
      return api.post(basePath, payload);
    },
    onSuccess: () => {
      toast({ title: isEdit ? "Artikel diperbarui" : "Artikel ditambahkan", tone: "ok" });
      void qc.invalidateQueries({ queryKey });
      void navigate({ to: listPath });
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
    mutationFn: async () => {
      if (!id) return;
      await api.delete(`${basePath}/${id}`);
    },
    onSuccess: () => {
      toast({ title: "Artikel dihapus", tone: "ok" });
      setConfirmDelete(false);
      void qc.invalidateQueries({ queryKey });
      void navigate({ to: listPath });
    },
    onError: (err) => {
      toast({
        title: "Gagal menghapus artikel",
        description: apiErrorMessage(err, "Coba lagi."),
        tone: "danger",
      });
    },
  });

  const effectiveSlug = slug.trim() || slugify(title) || "slug-artikel";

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

  if (isEdit && listQ.isSuccess && !post) {
    return (
      <div className="animate-page mx-auto flex w-full max-w-[1000px] flex-col gap-6">
        <EmptyState
          title="Artikel tidak ditemukan"
          hint="Artikel mungkin sudah dihapus atau tautannya salah."
          action={
            <Button variant="secondary" onClick={() => void navigate({ to: listPath })}>
              Kembali ke daftar
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="animate-page mx-auto flex w-full max-w-[1000px] flex-col gap-6 pb-8">
      <PageHeader
        title={isEdit ? "Ubah artikel" : "Tulis artikel"}
        description={
          scope === "console"
            ? "Artikel SEO untuk website utama Sesify."
            : "Konten tips, berita, atau promo untuk website direct booking."
        }
        actions={
          <Button
            type="button"
            variant="secondary"
            size="sm"
            leadingIcon={<IconEye size={14} />}
            onClick={() => setPreviewOpen(true)}
          >
            Pratinjau
          </Button>
        }
      />

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,640px)_minmax(0,1fr)]">
        {/* Kolom utama */}
        <div className="flex flex-col gap-4">
          <Card>
            <Card.Header title="Identitas Artikel" />
            <Card.Body className="flex flex-col gap-3.5">
              <ImageField
                label="Cover artikel"
                hint="PNG/JPG/WebP maks 8 MB"
                value={coverUrl}
                alt={title || "Cover artikel"}
                folder="blog"
                onChange={setCoverUrl}
              />
              <Field label="Judul" required>
                <Input
                  value={title}
                  placeholder="5 Tips Bermain Padel untuk Pemula"
                  onChange={(e) => setTitle(e.target.value)}
                  autoFocus
                />
              </Field>
              <Field label="Slug URL" hint="Otomatis dari judul bila dikosongkan.">
                <div className="flex items-center gap-1.5">
                  <span className="shrink-0 font-mono text-[12px] text-inkSecondary dark:text-darkSecondary">
                    /blog/
                  </span>
                  <Input
                    value={slug}
                    placeholder={slugify(title) || "tips-padel-pemula"}
                    onChange={(e) => setSlug(e.target.value)}
                    className="font-mono text-xs"
                  />
                </div>
              </Field>
              <Field
                label="Ringkasan (excerpt)"
                hint="Tampil pada kartu artikel dan meta deskripsi."
              >
                <Textarea
                  rows={2}
                  value={excerpt}
                  placeholder="Tiga kebiasaan sederhana supaya rally lebih konsisten saat mabar pertama kali."
                  onChange={(e) => setExcerpt(e.target.value)}
                />
              </Field>
            </Card.Body>
          </Card>

          <Card>
            <Card.Header
              title="Isi Artikel"
              meta="Gunakan toolbar untuk memformat teks, atau pindah ke tab Preview."
            />
            <Card.Body>
              <MarkdownEditor value={contentMd} onChange={setContentMd} rows={14} />
            </Card.Body>
          </Card>
        </div>

        {/* Kolom kanan */}
        <div className="flex flex-col gap-4">
          <Card>
            <Card.Header title="Publikasi" />
            <Card.Body className="flex flex-col gap-3">
              <div className="flex items-center justify-between text-xs">
                <span className="text-inkSecondary dark:text-darkSecondary">Status tayang</span>
                <Badge tone={status === "published" ? "ok" : "neutral"}>
                  {status === "published" ? "Tayang" : "Draft"}
                </Badge>
              </div>
              <SegmentedControl<PostStatus>
                ariaLabel="Status publikasi artikel"
                value={status}
                onChange={setStatus}
                options={[
                  { value: "draft", label: "Draft" },
                  { value: "published", label: "Tayang" },
                ]}
              />
              <p className="font-mono text-[11px] text-inkSecondary dark:text-darkSecondary">
                URL: /blog/{effectiveSlug}
              </p>
            </Card.Body>
          </Card>
        </div>
      </div>

      {/* Footer aksi */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-hairline pt-4 dark:border-darkHairline">
        <div>
          {isEdit ? (
            <Button
              type="button"
              variant="danger"
              size="sm"
              leadingIcon={<IconTrash size={14} />}
              disabled={remove.isPending || save.isPending}
              onClick={() => setConfirmDelete(true)}
            >
              Hapus artikel
            </Button>
          ) : null}
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => void navigate({ to: listPath })}
          >
            Batal
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={save.isPending || !title.trim()}
            onClick={() => save.mutate()}
            loading={save.isPending}
            loadingLabel="Menyimpan"
          >
            {"Simpan"}
          </Button>
        </div>
      </div>

      {/* Fullscreen-ish Preview Overlay menyerupai platform + switcher Desktop / Mobile */}
      {previewOpen ? (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-black/55 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="Pratinjau artikel"
        >
          {/* Top toolbar preview */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline bg-surface px-4 py-3 dark:border-darkHairline dark:bg-darkCard sm:px-6">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-inkPrimary dark:text-darkInk">
                Pratinjau Artikel
              </p>
              <p className="truncate font-mono text-[11px] text-inkSecondary dark:text-darkSecondary">
                {scope === "console" ? "sesify.id" : "domain-anda.com"}/blog/{effectiveSlug}
              </p>
            </div>

            <div className="flex items-center gap-3">
              <SegmentedControl<PreviewViewport>
                ariaLabel="Ukuran pratinjau"
                value={previewViewport}
                onChange={setPreviewViewport}
                options={[
                  { value: "desktop", label: "Desktop" },
                  { value: "mobile", label: "Mobile" },
                ]}
              />
              <Button
                type="button"
                variant="secondary"
                size="sm"
                leadingIcon={<IconClose size={14} />}
                onClick={() => setPreviewOpen(false)}
              >
                Tutup
              </Button>
            </div>
          </div>

          {/* Canvas pratinjau */}
          <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8 sm:py-8">
            <div
              className={
                previewViewport === "mobile"
                  ? "mx-auto w-full max-w-[390px] overflow-hidden rounded-[28px] border-[6px] border-inkPrimary/85 bg-white shadow-2xl dark:border-darkHairline"
                  : "mx-auto w-full max-w-4xl overflow-hidden rounded-2xl border border-hairline bg-white shadow-2xl dark:border-darkHairline"
              }
            >
              {/* Mock header website */}
              <header className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 text-slate-900 sm:px-8">
                <div className="flex items-center gap-2 text-xs font-semibold">
                  <span className="h-2.5 w-2.5 rounded-full bg-slate-900" />
                  <span>{scope === "console" ? "Sesify" : "Website Tenant"}</span>
                </div>
                <span className="text-[11px] text-slate-500">Blog / Artikel</span>
              </header>

              {/* Isi artikel */}
              <article
                className={
                  previewViewport === "mobile"
                    ? "space-y-5 px-5 py-6 text-slate-900"
                    : "mx-auto max-w-2xl space-y-6 px-8 py-10 text-slate-900"
                }
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <Badge tone={status === "published" ? "ok" : "neutral"}>
                      {status === "published" ? "Tayang" : "Draft"}
                    </Badge>
                    <span>·</span>
                    <span>
                      {new Date().toLocaleDateString("id-ID", {
                        day: "numeric",
                        month: "long",
                        year: "numeric",
                      })}
                    </span>
                    <span>·</span>
                    <span>
                      {Math.max(
                        1,
                        Math.ceil(
                          (contentMd.trim().split(/\s+/).filter(Boolean).length || 1) / 200,
                        ),
                      )}{" "}
                      mnt baca
                    </span>
                  </div>

                  <h1
                    className={
                      previewViewport === "mobile"
                        ? "font-display text-2xl font-bold leading-snug tracking-tight text-slate-950"
                        : "font-display text-3xl font-bold leading-tight tracking-tight text-slate-950 sm:text-4xl"
                    }
                  >
                    {title.trim() || "Judul Artikel"}
                  </h1>

                  {excerpt.trim() ? (
                    <p className="text-sm leading-relaxed text-slate-600 sm:text-base">
                      {excerpt.trim()}
                    </p>
                  ) : null}
                </div>

                {coverUrl ? (
                  <img
                    src={coverUrl}
                    alt={title || "Cover artikel"}
                    className={
                      previewViewport === "mobile"
                        ? "h-48 w-full rounded-xl object-cover"
                        : "h-72 w-full rounded-2xl object-cover sm:h-80"
                    }
                  />
                ) : null}

                <div className="border-t border-slate-200 pt-5 [&_*]:text-slate-800 [&_blockquote]:border-slate-300 [&_blockquote]:text-slate-600 [&_h1]:text-slate-950 [&_h2]:text-slate-950 [&_h3]:text-slate-950">
                  <MarkdownPreview content={contentMd} />
                </div>
              </article>
            </div>
          </div>
        </div>
      ) : null}

      <ConfirmDialog
        open={confirmDelete}
        title="Hapus artikel?"
        description={title ? `Artikel "${title}" akan dihapus permanen.` : undefined}
        confirmLabel="Hapus"
        destructive
        busy={remove.isPending}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => remove.mutate()}
      />
    </div>
  );
}

export function TenantPostFormPage() {
  return <PostFormView scope="tenant" />;
}

export function ConsolePostFormPage() {
  return <PostFormView scope="console" />;
}
