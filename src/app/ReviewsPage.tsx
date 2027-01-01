import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiErrorMessage } from "@/features/content/service";
import { api } from "@/lib/api";
import { Badge } from "@/shared/Badge";
import { Button } from "@/shared/Button";
import { Card } from "@/shared/Card";
import { PageHeader } from "@/shared/PageHeader";
import { EmptyState, ErrorState, LoadingState } from "@/shared/States";
import { useToast } from "@/shared/Toast";

interface ReviewRecord {
  id: string;
  booking_id: string;
  rating: number;
  comment: string;
  is_visible: boolean;
  is_pinned: boolean;
  created_at: string;
}

export default function ReviewsPage() {
  const qc = useQueryClient();
  const { toast } = useToast();

  const query = useQuery({
    queryKey: ["tenant-reviews"],
    queryFn: async () => {
      const res = await api.get("/api/tenant/v1/reviews");
      const data = res.data as { items?: ReviewRecord[] } | ReviewRecord[] | null;
      return Array.isArray(data) ? data : (data?.items ?? []);
    },
  });

  const moderate = useMutation({
    mutationFn: ({
      id,
      patch,
    }: {
      id: string;
      patch: { is_visible?: boolean; is_pinned?: boolean };
    }) => api.patch(`/api/tenant/v1/reviews/${id}`, patch),
    onSuccess: () => {
      toast({ title: "Status ulasan diperbarui" });
      void qc.invalidateQueries({ queryKey: ["tenant-reviews"] });
    },
    onError: (err) => {
      toast({
        title: "Gagal memperbarui ulasan",
        description: apiErrorMessage(err, "Coba lagi."),
        tone: "danger",
      });
    },
  });

  const items = query.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Ulasan & Testimoni"
        description="Moderasi review pelanggan dari portal booking dan sematkan yang terbaik ke website."
      />

      {query.isLoading ? (
        <LoadingState rows={4} />
      ) : query.isError ? (
        <ErrorState
          error={query.error}
          title="Gagal memuat ulasan"
          hint={apiErrorMessage(query.error, "Coba muat ulang.")}
          onRetry={() => void query.refetch()}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="Belum ada ulasan"
          hint="Ulasan yang dikirim pelanggan setelah sesi selesai akan muncul di sini."
        />
      ) : (
        <div className="space-y-3">
          {items.map((r) => (
            <Card key={r.id} className="flex flex-wrap items-start justify-between gap-4 p-5">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-ink">{"★".repeat(r.rating)}</span>
                  {r.is_pinned && <Badge tone="info">Disematkan</Badge>}
                  <Badge tone={r.is_visible ? "ok" : "neutral"}>
                    {r.is_visible ? "Tampil" : "Disembunyikan"}
                  </Badge>
                </div>
                <p className="max-w-2xl text-sm text-ink-muted">
                  {r.comment || "(Tanpa komentar)"}
                </p>
                <p className="text-xs text-ink-muted">
                  {new Date(r.created_at).toLocaleDateString("id-ID", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </p>
              </div>
              <div className="flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={moderate.isPending}
                  onClick={() => moderate.mutate({ id: r.id, patch: { is_pinned: !r.is_pinned } })}
                >
                  {r.is_pinned ? "Lepas Pin" : "Pin"}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={moderate.isPending}
                  onClick={() =>
                    moderate.mutate({ id: r.id, patch: { is_visible: !r.is_visible } })
                  }
                >
                  {r.is_visible ? "Sembunyikan" : "Tampilkan"}
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
