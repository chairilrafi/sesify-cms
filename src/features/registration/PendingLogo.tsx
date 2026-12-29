import * as React from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Button } from "@/shared/Button";
import { Dialog } from "@/shared/Dialog";
import { clearRegistrationDraft, readRegistrationDraft } from "./draft";

export function PendingRegistrationLogo() {
  const { user } = useAuth();
  const tenantId = user?.role === "owner" ? user.tenant_id : null;
  const [logo, setLogo] = React.useState<File | null>(null);
  const [expected, setExpected] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [url, setUrl] = React.useState("");
  const activeTenant = React.useRef(tenantId);
  activeTenant.current = tenantId;

  React.useEffect(() => {
    let cancelled = false;
    setLogo(null);
    setExpected(null);
    setError(null);
    setUrl("");
    setBusy(false);
    if (!tenantId) return;
    void readRegistrationDraft().then(async (draft) => {
      if (cancelled || !draft || draft.tenantId !== tenantId) return;
      if (!draft.logo) {
        await clearRegistrationDraft(tenantId);
        return;
      }
      setLogo(draft.logo);
      try {
        const res = await api.get("/api/tenant/v1/settings");
        if (!cancelled) setExpected((res.data as { logo_url?: string | null }).logo_url ?? "");
      } catch {
        if (!cancelled)
          setError("Logo tersimpan di perangkat ini. Coba lagi untuk melanjutkan unggahan.");
      }
    });
    return () => {
      cancelled = true;
    };
  }, [tenantId]);

  React.useEffect(() => {
    if (!logo) return;
    const objectUrl = URL.createObjectURL(logo);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [logo]);

  async function skip() {
    if (busy) return;
    const owner = tenantId;
    if (!owner) return;
    await clearRegistrationDraft(owner);
    if (activeTenant.current === owner) setLogo(null);
  }

  async function apply() {
    if (!logo || busy) return;
    const owner = tenantId;
    if (!owner) return;
    setBusy(true);
    setError(null);
    try {
      if (expected === null) {
        const res = await api.get("/api/tenant/v1/settings");
        if (activeTenant.current === owner)
          setExpected((res.data as { logo_url?: string | null }).logo_url ?? "");
        return;
      }
      const body = new FormData();
      body.append("image", logo);
      body.append("expected_logo_url", expected);
      await api.post("/api/tenant/v1/settings/logo", body, {
        headers: { "Content-Type": undefined },
      });
      await clearRegistrationDraft(owner);
      if (activeTenant.current === owner) setLogo(null);
    } catch (err) {
      if (activeTenant.current !== owner) return;
      const response = (err as { response?: { status?: number; data?: { message?: string } } })
        ?.response;
      if (response?.status === 409) {
        setExpected(null);
        setError("Logo website berubah di perangkat lain. Muat logo terbaru sebelum memilih lagi.");
      } else
        setError(
          response?.data?.message ??
            "Logo belum berhasil diunggah. Coba lagi atau lanjut tanpa logo.",
        );
    } finally {
      if (activeTenant.current === owner) setBusy(false);
    }
  }

  return (
    <Dialog
      open={!!logo}
      onClose={() => void skip()}
      title="Satu sentuhan terakhir"
      description="Pasang logo pilihan Anda pada website. Langkah ini bisa dilewati."
      footer={
        <>
          <Button variant="ghost" disabled={busy} onClick={() => void skip()}>
            Lanjut tanpa logo
          </Button>
          <Button disabled={busy} onClick={() => void apply()}>
            {busy
              ? "Menyimpan…"
              : expected === null
                ? "Muat ulang"
                : expected
                  ? "Ganti dengan logo ini"
                  : "Pasang logo"}
          </Button>
        </>
      }
    >
      <div className="flex items-center justify-center rounded-[18px] border border-hairline bg-subtle p-5 dark:border-darkHairline dark:bg-darkSubtle">
        {url ? (
          <img src={url} alt="Logo usaha pilihan Anda" className="h-24 max-w-full object-contain" />
        ) : null}
      </div>
      {expected ? (
        <p className="mt-3 text-[12px] text-inkSecondary dark:text-darkSecondary">
          Website sudah memiliki logo. Logo yang ada hanya diganti jika Anda memilih tombol ganti.
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="mt-3 text-[12px] text-danger">
          {error}
        </p>
      ) : null}
    </Dialog>
  );
}
