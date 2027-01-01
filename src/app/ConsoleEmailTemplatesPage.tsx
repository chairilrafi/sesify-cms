import { useMutation, useQuery } from "@tanstack/react-query";
import * as React from "react";
import { apiErrorMessage } from "@/features/content/service";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Badge } from "@/shared/Badge";
import { Banner } from "@/shared/Banner";
import { Button } from "@/shared/Button";
import { Card } from "@/shared/Card";
import { Input } from "@/shared/Input";
import { IconArrowUpRight, IconMonitor, IconPanelLeft } from "@/shared/icons";
import { PageHeader } from "@/shared/PageHeader";
import { SegmentedControl } from "@/shared/SegmentedControl";
import { EmptyState, ErrorState, LoadingState } from "@/shared/States";
import { useToast } from "@/shared/Toast";

interface EmailTemplateMeta {
  code: string;
  name: string;
  category: string;
  subject: string;
  fields: string[];
}

interface ListResponse {
  mailer_enabled: boolean;
  items: EmailTemplateMeta[];
}

interface PreviewResponse extends EmailTemplateMeta {
  html: string;
  sample_data: Record<string, unknown>;
}

export default function ConsoleEmailTemplatesPage() {
  const { user } = useAuth();
  const { toast } = useToast();

  const [selectedCode, setSelectedCode] = React.useState("customer_magic_link");
  const [viewport, setViewport] = React.useState<"desktop" | "mobile">("desktop");
  const [testTo, setTestTo] = React.useState(user?.email ?? "");

  React.useEffect(() => {
    if (!testTo && user?.email) {
      setTestTo(user.email);
    }
  }, [testTo, user?.email]);

  const listQ = useQuery({
    queryKey: ["console-email-templates"],
    queryFn: async () => {
      const res = await api.get("/api/console/v1/email-templates");
      return res.data as ListResponse;
    },
  });

  const previewQ = useQuery({
    queryKey: ["console-email-template-preview", selectedCode],
    queryFn: async () => {
      const res = await api.get(`/api/console/v1/email-templates/${selectedCode}/preview`);
      return res.data as PreviewResponse;
    },
    enabled: Boolean(selectedCode),
  });

  const testSend = useMutation({
    mutationFn: async () => {
      const res = await api.post(`/api/console/v1/email-templates/${selectedCode}/test`, {
        to: testTo.trim(),
      });
      return res.data as { sent: boolean; template: string; to: string };
    },
    onSuccess: (d) => {
      toast({
        title: "Email tes terkirim",
        description: `${d.template} → ${d.to}`,
        tone: "ok",
      });
    },
    onError: (err) => {
      toast({
        title: "Gagal mengirim email tes",
        description: apiErrorMessage(err, "Periksa konfigurasi & deployment smtp-api."),
        tone: "danger",
      });
    },
  });

  const items = listQ.data?.items ?? [];
  const mailerEnabled = listQ.data?.mailer_enabled ?? false;
  const grouped = React.useMemo(() => {
    const map = new Map<string, EmailTemplateMeta[]>();
    for (const it of items) {
      const arr = map.get(it.category) ?? [];
      arr.push(it);
      map.set(it.category, arr);
    }
    return Array.from(map.entries());
  }, [items]);

  const preview = previewQ.data;

  return (
    <div className="animate-page space-y-6">
      <PageHeader
        title="Email Template"
        description="Kelola, preview desktop/mobile, dan kirim tes untuk 10 email transaksional SSOT SESIFY."
        actions={
          listQ.data ? (
            <Badge tone={mailerEnabled ? "ok" : "warn"}>
              {mailerEnabled ? "Gateway Aktif" : "Gateway Belum Diatur"}
            </Badge>
          ) : null
        }
      />

      {listQ.data && !mailerEnabled ? (
        <Banner tone="warn" title="Gateway smtp-api belum dikonfigurasi">
          Preview tetap berjalan menggunakan template ter-embed, tetapi kirim tes email memerlukan{" "}
          <span className="font-mono">SMTP_API_URL</span> dan{" "}
          <span className="font-mono">SMTP_API_KEY</span> di env{" "}
          <span className="font-mono">sesify-api</span>.
        </Banner>
      ) : null}

      {listQ.isError ? (
        <ErrorState error={listQ.error} onRetry={() => void listQ.refetch()} />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Sidebar list 10 template */}
          <Card className="lg:col-span-4">
            <Card.Header
              title="Daftar Template"
              meta={listQ.data ? `${items.length} template` : undefined}
            />
            <Card.Body className="space-y-4 p-3">
              {listQ.isLoading ? (
                <LoadingState rows={6} />
              ) : grouped.length === 0 ? (
                <EmptyState title="Belum ada template" hint="Katalog template kosong." />
              ) : (
                grouped.map(([category, groupItems]) => (
                  <div key={category} className="space-y-1.5">
                    <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-inkSecondary dark:text-darkSecondary">
                      {category}
                    </p>
                    <div className="space-y-1">
                      {groupItems.map((it) => {
                        const active = it.code === selectedCode;
                        return (
                          <button
                            key={it.code}
                            type="button"
                            onClick={() => setSelectedCode(it.code)}
                            className={`flex w-full flex-col items-start rounded-[12px] border px-3 py-2 text-left transition ${
                              active
                                ? "border-inkPrimary bg-inkPrimary text-white dark:border-limeAccent dark:bg-limeAccent dark:text-inkPrimary"
                                : "border-transparent hover:bg-subtle dark:hover:bg-darkSubtle"
                            }`}
                          >
                            <span className="text-[13px] font-semibold">{it.name}</span>
                            <span
                              className={`font-mono text-[11px] ${
                                active ? "opacity-80" : "text-inkSecondary dark:text-darkSecondary"
                              }`}
                            >
                              {it.code}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </Card.Body>
          </Card>

          {/* Workbench Preview & Test Send */}
          <Card className="lg:col-span-8">
            <Card.Header
              title={preview?.name ?? selectedCode}
              meta={preview ? preview.subject : "Memuat template…"}
              action={
                <SegmentedControl<"desktop" | "mobile">
                  ariaLabel="Ukuran preview email"
                  value={viewport}
                  onChange={setViewport}
                  options={[
                    {
                      value: "desktop",
                      label: (
                        <span className="inline-flex items-center gap-1.5">
                          <IconMonitor size={13} />
                          Desktop
                        </span>
                      ),
                    },
                    {
                      value: "mobile",
                      label: (
                        <span className="inline-flex items-center gap-1.5">
                          <IconPanelLeft size={13} />
                          Mobile
                        </span>
                      ),
                    },
                  ]}
                />
              }
            />
            <Card.Body className="space-y-4">
              {preview ? (
                <>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="mr-1 text-[11px] font-semibold text-inkSecondary dark:text-darkSecondary">
                      Variabel:
                    </span>
                    {preview.fields.map((f) => (
                      <Badge key={f} tone="neutral" dot={false}>
                        <span className="font-mono">{`{{.${f}}}`}</span>
                      </Badge>
                    ))}
                  </div>

                  {/* Test send bar */}
                  <div className="flex flex-col gap-2 rounded-[14px] border border-hairline bg-subtle/60 p-3 sm:flex-row sm:items-center dark:border-darkHairline dark:bg-darkSubtle/50">
                    <Input
                      type="email"
                      value={testTo}
                      onChange={(e) => setTestTo(e.target.value)}
                      placeholder="Email tujuan tes (mis. chairilrafi11@gmail.com)"
                      aria-label="Email tujuan tes"
                      className="flex-1 bg-surface dark:bg-darkCard"
                    />
                    <Button
                      size="sm"
                      loading={testSend.isPending}
                      loadingLabel="Mengirim email tes"
                      disabled={!testTo.trim() || !mailerEnabled}
                      leadingIcon={<IconArrowUpRight size={14} />}
                      onClick={() => testSend.mutate()}
                    >
                      Kirim Tes
                    </Button>
                  </div>

                  {/* Sandboxed iframe preview */}
                  <div className="flex justify-center rounded-[16px] border border-hairline bg-subtle p-4 dark:border-darkHairline dark:bg-darkSubtle">
                    <iframe
                      title={`Preview ${preview.code}`}
                      sandbox=""
                      srcDoc={preview.html}
                      className={`h-[680px] rounded-[12px] border border-hairline bg-white shadow-card transition-all duration-300 dark:border-darkHairline ${
                        viewport === "mobile" ? "w-[375px]" : "w-full"
                      }`}
                    />
                  </div>
                </>
              ) : previewQ.isError ? (
                <ErrorState error={previewQ.error} onRetry={() => void previewQ.refetch()} />
              ) : (
                <LoadingState rows={6} />
              )}
            </Card.Body>
          </Card>
        </div>
      )}
    </div>
  );
}
