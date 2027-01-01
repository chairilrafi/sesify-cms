import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import * as React from "react";
import { apiErrorMessage } from "@/features/content/service";
import { api } from "@/lib/api";
import { Badge } from "@/shared/Badge";
import { Button } from "@/shared/Button";
import { Card } from "@/shared/Card";
import { DataTable, type RowAction } from "@/shared/DataTable";
import { ConfirmDialog } from "@/shared/Dialog";
import type { FilterDropdownOption } from "@/shared/FilterDropdown";
import { IconBook, IconEdit, IconPlus, IconTag, IconTrash } from "@/shared/icons";
import { ListCard } from "@/shared/ListCard";
import { PageHeader } from "@/shared/PageHeader";
import { StatCard } from "@/shared/StatCard";
import { StatSkeleton } from "@/shared/States";
import { Thumbnail } from "@/shared/Thumbnail";
import { useToast } from "@/shared/Toast";
import type { ViewMode } from "@/shared/ViewToggle";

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

type StatusFilter = "" | "published" | "draft";

const STATUS_OPTIONS: FilterDropdownOption[] = [
  { value: "published", label: "Tayang", dotColor: "var(--status-ok-fg)" },
  { value: "draft", label: "Draft", dotColor: "var(--status-neutral-fg)" },
];

const statusBadge = (status: PostRecord["status"]) =>
  status === "published" ? <Badge tone="ok">Tayang</Badge> : <Badge tone="neutral">Draft</Badge>;

function PostCover({ post, size = "card" }: { post: PostRecord; size?: "card" | "sm" }) {
  const [failed, setFailed] = React.useState(false);

  if (post.cover_url && !failed) {
    return (
      <img
        src={post.cover_url}
        alt={post.title}
        onError={() => setFailed(true)}
        className={
          size === "sm"
            ? "h-8 w-11 shrink-0 rounded-[6px] border border-hairline dark:border-darkHairline object-cover"
            : "h-full w-full object-cover transition-transform duration-300 ease-soft group-hover:scale-[1.03]"
        }
      />
    );
  }

  return size === "sm" ? (
    <Thumbnail seed={post.title} size="sm" />
  ) : (
    <Thumbnail
      seed={post.title}
      className="transition-transform duration-300 ease-soft group-hover:scale-[1.03]"
    />
  );
}

function PostsView({ scope }: { scope: "tenant" | "console" }) {
  const basePath = scope === "console" ? "/api/console/v1/posts" : "/api/tenant/v1/posts";
  const newPath = scope === "console" ? "/console/posts/new" : "/posts/new";
  const editPath = scope === "console" ? "/console/posts/$id/edit" : "/posts/$id/edit";
  const queryKey = ["posts", scope];

  const navigate = useNavigate();
  const qc = useQueryClient();
  const { toast } = useToast();

  const [view, setView] = React.useState<ViewMode>("grid");
  const [q, setQ] = React.useState("");
  const [filter, setFilter] = React.useState<StatusFilter>("");
  const [pendingDelete, setPendingDelete] = React.useState<PostRecord | null>(null);

  const query = useQuery({
    queryKey,
    queryFn: async () => {
      const res = await api.get(basePath);
      const data = res.data as { items?: PostRecord[] } | PostRecord[] | null;
      return Array.isArray(data) ? data : (data?.items ?? []);
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`${basePath}/${id}`),
    onSuccess: () => {
      toast({ title: "Artikel dihapus", tone: "ok" });
      setPendingDelete(null);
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
  const publishedCount = items.filter((p) => p.status === "published").length;
  const draftCount = items.length - publishedCount;
  const publishedPct = items.length > 0 ? Math.round((publishedCount / items.length) * 100) : 0;

  const filtered = React.useMemo(() => {
    const needle = q.trim().toLowerCase();
    return items.filter((p) => {
      if (filter && p.status !== filter) return false;
      if (!needle) return true;
      return [p.title, p.slug, p.excerpt].some((v) => (v ?? "").toLowerCase().includes(needle));
    });
  }, [items, q, filter]);

  const hasFilters = Boolean(filter) || Boolean(q.trim());
  const resetFilters = () => {
    setQ("");
    setFilter("");
  };

  const openEdit = (p: PostRecord) => {
    void navigate({ to: editPath, params: { id: p.id } });
  };

  const actionsFor = (p: PostRecord): RowAction[] => [
    {
      label: "Ubah",
      icon: <IconEdit size={14} />,
      onClick: () => openEdit(p),
    },
    {
      label: "Hapus",
      tone: "danger",
      icon: <IconTrash size={14} />,
      onClick: () => setPendingDelete(p),
    },
  ];

  const showEmpty = !query.isLoading && !query.isError && items.length === 0;

  return (
    <div className="animate-page space-y-6">
      <PageHeader
        title={scope === "console" ? "Blog Sesify" : "Blog & Artikel"}
        description={
          scope === "console"
            ? "Kelola artikel SEO untuk website utama Sesify."
            : "Tulis tips, promo, atau berita yang tampil di website direct booking."
        }
        actions={
          <Button
            size="sm"
            leadingIcon={<IconPlus size={14} />}
            onClick={() => void navigate({ to: newPath })}
          >
            Tulis Artikel
          </Button>
        }
      />

      {query.isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <StatSkeleton key={i} />
          ))}
        </div>
      ) : query.isError ? null : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatCard label="Total artikel" value={items.length} />
          <StatCard
            label="Tayang"
            value={publishedCount}
            pill={items.length > 0 ? `${publishedPct}%` : undefined}
            pillTone="sage"
          />
          <StatCard label="Draft" value={draftCount} />
        </div>
      )}

      <Card>
        <Card.Body className="p-0">
          <DataTable<PostRecord>
            getRowId={(p) => p.id}
            columns={[
              {
                key: "title",
                header: "Artikel",
                cell: (p) => (
                  <div className="flex items-center gap-2.5">
                    <PostCover post={p} size="sm" />
                    <span className="truncate font-medium text-inkPrimary dark:text-darkInk">
                      {p.title}
                    </span>
                  </div>
                ),
              },
              {
                key: "slug",
                header: "Slug",
                cell: (p) => <span className="font-mono text-xs">/{p.slug}</span>,
              },
              {
                key: "excerpt",
                header: "Ringkasan",
                cell: (p) => (
                  <span className="line-clamp-1 max-w-[280px] text-inkSecondary dark:text-darkSecondary">
                    {p.excerpt || "—"}
                  </span>
                ),
              },
              {
                key: "status",
                header: "Status",
                cell: (p) => statusBadge(p.status),
              },
            ]}
            rows={filtered}
            isLoading={query.isLoading}
            error={query.isError}
            errorDetail={query.error}
            onRetry={() => void query.refetch()}
            search={{
              value: q,
              onChange: setQ,
              placeholder: "Cari judul, slug, atau ringkasan…",
              ariaLabel: "Cari artikel",
            }}
            filters={[
              {
                kind: "dropdown",
                ariaLabel: "Filter status artikel",
                placeholder: "Semua status",
                icon: <IconTag size={13} />,
                value: filter,
                onChange: (v) => setFilter(v as StatusFilter),
                options: STATUS_OPTIONS,
              },
            ]}
            onReset={hasFilters ? resetFilters : undefined}
            view={{ value: view, onChange: setView }}
            grid={{
              render: (p) => (
                <ListCard
                  onClick={() => openEdit(p)}
                  media={<PostCover post={p} />}
                  badge={statusBadge(p.status)}
                  title={p.title}
                  subtitle={p.excerpt || "Belum ada ringkasan artikel."}
                  description={
                    <span className="inline-flex rounded-[6px] bg-subtle dark:bg-darkSubtle px-1.5 py-0.5 font-mono text-[12px] text-inkSecondary dark:text-darkSecondary">
                      /{p.slug}
                    </span>
                  }
                  actions={[actionsFor(p)[0]]}
                />
              ),
            }}
            actions={actionsFor}
            onRowClick={openEdit}
            empty={
              showEmpty
                ? {
                    icon: <IconBook size={16} />,
                    title: "Belum ada artikel",
                    hint: "Mulai buat artikel pertama untuk menarik trafik organik.",
                    action: (
                      <Button
                        size="sm"
                        leadingIcon={<IconPlus size={14} />}
                        onClick={() => void navigate({ to: newPath })}
                      >
                        Tulis Artikel
                      </Button>
                    ),
                  }
                : {
                    title: "Tidak ada artikel cocok",
                    hint: "Ubah kata kunci atau filter status.",
                    action: (
                      <Button size="sm" variant="ghost" onClick={resetFilters}>
                        Reset filter
                      </Button>
                    ),
                  }
            }
          />
        </Card.Body>
      </Card>

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Hapus artikel?"
        description={
          pendingDelete ? `Artikel "${pendingDelete.title}" akan dihapus permanen.` : undefined
        }
        confirmLabel="Hapus"
        destructive
        busy={remove.isPending}
        onClose={() => setPendingDelete(null)}
        onConfirm={() => pendingDelete && remove.mutate(pendingDelete.id)}
      />
    </div>
  );
}

export function TenantPostsPage() {
  return <PostsView scope="tenant" />;
}

export function ConsolePostsPage() {
  return <PostsView scope="console" />;
}
