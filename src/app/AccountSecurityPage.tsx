import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import * as React from "react";
import { api, clearTokens } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Button } from "@/shared/Button";
import { Card } from "@/shared/Card";
import { GOOGLE_ENABLED, GoogleButton } from "@/shared/GoogleButton";
import { Field, Input } from "@/shared/Input";

const ROOT = "/api/console/v1/auth/2fa";
type Status = { enabled: boolean; recovery_codes_remaining: number };
type Enrollment = {
  enrollment_id: string;
  provisioning_uri: string;
  manual_key: string;
  qr_code_data_url?: string;
  expires_at: string;
};
type Action = "enroll" | "disable" | "recovery-codes";

export default function AccountSecurityPage() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const statusQ = useQuery({
    queryKey: ["account-2fa-status"],
    queryFn: async () => (await api.get(ROOT)).data as Status,
  });
  const [statusOverride, setStatusOverride] = React.useState<Status | null>(null);
  const status = statusOverride ?? statusQ.data ?? null;
  const [enrollment, setEnrollment] = React.useState<Enrollment | null>(null);
  const [codes, setCodes] = React.useState<string[] | null>(null);
  const [saved, setSaved] = React.useState(false);
  const [action, setAction] = React.useState<Action>("enroll");
  const [actionPicked, setActionPicked] = React.useState(false);
  const [password, setPassword] = React.useState("");
  const [googleCredential, setGoogleCredential] = React.useState("");
  const [factor, setFactor] = React.useState("");
  const [recovery, setRecovery] = React.useState(false);
  const [message, setMessage] = React.useState("");
  const [uncertain, setUncertain] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const enrollmentExpired = !!enrollment && Date.parse(enrollment.expires_at) <= Date.now();

  React.useEffect(() => {
    if (statusQ.data && !actionPicked) {
      setAction(statusQ.data.enabled ? "recovery-codes" : "enroll");
    }
  }, [statusQ.data, actionPicked]);

  const setStatus = (next: Status) => {
    setStatusOverride(next);
    qc.setQueryData(["account-2fa-status"], next);
  };
  const displayMessage = message || (statusQ.isError ? "Status keamanan tidak dapat dimuat." : "");
  async function run(e: React.FormEvent) {
    e.preventDefault();
    if (enrollmentExpired) {
      setMessage("Waktu aktivasi habis. Mulai ulang.");
      return;
    }
    setBusy(true);
    setMessage("");
    setUncertain(false);
    try {
      const reauth = googleCredential ? { google_credential: googleCredential } : { password };
      if (action === "enroll" && !enrollment) {
        const res = await api.post(`${ROOT}/enroll`, reauth);
        setEnrollment(res.data as Enrollment);
        setPassword("");
        setGoogleCredential("");
        setFactor("");
      } else if (action === "enroll" && enrollment) {
        const res = await api.post(`${ROOT}/confirm`, {
          enrollment_id: enrollment.enrollment_id,
          code: factor,
        });
        setCodes((res.data as { recovery_codes: string[] }).recovery_codes);
        clearTokens();
        setSaved(false);
        setEnrollment(null);
        setFactor("");
      } else {
        const res = await api.post(`${ROOT}/${action}`, {
          ...reauth,
          [recovery ? "recovery_code" : "code"]: factor,
        });
        clearTokens();
        if (action === "recovery-codes") {
          setCodes((res.data as { recovery_codes: string[] }).recovery_codes);
          setSaved(false);
        } else {
          setStatus({ enabled: false, recovery_codes_remaining: 0 });
          setSaved(true);
        }
        setPassword("");
        setGoogleCredential("");
        setFactor("");
      }
    } catch (err) {
      if ((enrollment || action !== "enroll") && !(err as { response?: unknown }).response)
        setUncertain(true);
      const response = (err as { response?: { data?: { error_code?: string; message?: string } } })
        .response?.data;
      setMessage(
        response?.error_code === "OTP_INVALID"
          ? "Kode tidak valid."
          : response?.error_code === "CHALLENGE_EXPIRED"
            ? "Waktu habis. Mulai lagi."
            : (response?.message ?? "Perubahan keamanan gagal. Coba lagi."),
      );
    } finally {
      setBusy(false);
    }
  }
  function download() {
    if (!codes) return;
    const url = URL.createObjectURL(new Blob([`${codes.join("\n")}\n`], { type: "text/plain" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "sesify-recovery-codes.txt";
    link.click();
    URL.revokeObjectURL(url);
  }
  function signInAgain() {
    setCodes(null);
    logout();
    void navigate({ to: "/login", replace: true });
  }
  const needReauth = !enrollment && !codes && !saved;
  return (
    <div className="mx-auto max-w-2xl space-y-5 p-5">
      <h1 className="text-2xl font-bold">Keamanan akun</h1>
      <Card className="space-y-4">
        {!status && !displayMessage && <p>Memuat status…</p>}
        {status && (
          <p>
            Autentikasi dua faktor: <strong>{status.enabled ? "Aktif" : "Nonaktif"}</strong>
            {status.enabled ? ` · ${status.recovery_codes_remaining} kode pemulihan tersisa` : ""}
          </p>
        )}
        {status && !codes && !saved && (
          <div className="flex flex-wrap gap-2">
            {!status.enabled ? (
              <Button
                type="button"
                disabled={busy}
                onClick={() => {
                  setActionPicked(true);
                  setAction("enroll");
                  setEnrollment(null);
                  setMessage("");
                }}
              >
                Aktifkan 2FA
              </Button>
            ) : (
              <>
                <Button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setActionPicked(true);
                    setAction("recovery-codes");
                    setMessage("");
                  }}
                >
                  Buat ulang kode pemulihan
                </Button>
                <Button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setActionPicked(true);
                    setAction("disable");
                    setMessage("");
                  }}
                >
                  Nonaktifkan 2FA
                </Button>
              </>
            )}
          </div>
        )}
        {codes && (
          <div className="space-y-3">
            <p role="status">
              Simpan 8 kode ini sekarang. Kode hanya ditampilkan sekali dan kode lama tidak berlaku.
            </p>
            <pre className="rounded-xl bg-subtle dark:bg-darkSubtle p-4 select-all">
              {codes.join("\n")}
            </pre>
            <Button type="button" onClick={download}>
              Unduh kode
            </Button>
            <label className="flex gap-2">
              <input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} />{" "}
              Saya sudah menyimpan kode pemulihan
            </label>
            <Button type="button" disabled={!saved} onClick={signInAgain}>
              Masuk kembali
            </Button>
          </div>
        )}
        {saved && !codes && (
          <div className="space-y-3">
            <p>Perubahan keamanan berhasil. Masuk kembali untuk melanjutkan.</p>
            <Button type="button" onClick={signInAgain}>
              Masuk kembali
            </Button>
          </div>
        )}
        {status && !codes && !saved && (
          <form className="space-y-4" onSubmit={run}>
            {needReauth && (
              <>
                <p>Autentikasi ulang dengan kata sandi atau Google.</p>
                <Field label="Kata sandi" htmlFor="security-password">
                  <Input
                    id="security-password"
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setGoogleCredential("");
                    }}
                  />
                </Field>
                {GOOGLE_ENABLED && (
                  <GoogleButton
                    onCredential={(credential) => {
                      setGoogleCredential(credential);
                      setPassword("");
                    }}
                    onError={setMessage}
                  />
                )}
                {googleCredential && <p role="status">Google terhubung untuk autentikasi ulang.</p>}
              </>
            )}
            {enrollment && (
              <div className="space-y-2">
                <p>Pindai QR di aplikasi authenticator atau masukkan kunci manual:</p>
                {enrollment.qr_code_data_url && (
                  <img
                    src={enrollment.qr_code_data_url}
                    alt="QR aktivasi authenticator"
                    width={200}
                    height={200}
                  />
                )}
                <a className="auth-link break-all" href={enrollment.provisioning_uri}>
                  Buka aplikasi authenticator
                </a>
                <p className="break-all select-all font-mono">{enrollment.manual_key}</p>
                <Button
                  type="button"
                  onClick={() => void navigator.clipboard.writeText(enrollment.manual_key)}
                >
                  Salin kunci
                </Button>
                <p>Berlaku sampai {new Date(enrollment.expires_at).toLocaleTimeString("id-ID")}.</p>
                {enrollmentExpired && (
                  <Button
                    type="button"
                    onClick={() => {
                      setEnrollment(null);
                      setFactor("");
                    }}
                  >
                    Mulai ulang aktivasi
                  </Button>
                )}
              </div>
            )}
            {(enrollment || action !== "enroll") && (
              <>
                <Field
                  label={recovery ? "Kode pemulihan" : "Kode authenticator"}
                  htmlFor="security-factor"
                >
                  <Input
                    id="security-factor"
                    autoComplete="one-time-code"
                    value={factor}
                    onChange={(e) => setFactor(e.target.value)}
                  />
                </Field>
                {action !== "enroll" && (
                  <button
                    type="button"
                    disabled={busy}
                    className="auth-link"
                    onClick={() => {
                      setRecovery(!recovery);
                      setFactor("");
                    }}
                  >
                    {recovery ? "Gunakan authenticator" : "Gunakan kode pemulihan"}
                  </button>
                )}
              </>
            )}
            <Button
              type="submit"
              disabled={
                busy ||
                enrollmentExpired ||
                (needReauth && !password && !googleCredential) ||
                ((enrollment || action !== "enroll") && !factor)
              }
            >
              {busy
                ? "Memproses…"
                : enrollment
                  ? "Konfirmasi 2FA"
                  : action === "enroll"
                    ? "Mulai aktivasi"
                    : action === "disable"
                      ? "Nonaktifkan 2FA"
                      : "Buat ulang kode"}
            </Button>
          </form>
        )}
        {displayMessage && (
          <p role="alert" className="auth-error">
            {displayMessage}
          </p>
        )}
        {uncertain && (
          <Button type="button" onClick={signInAgain}>
            Masuk dengan authenticator lalu buat ulang kode
          </Button>
        )}
        <p className="text-sm">
          Jika respons konfirmasi atau kode pemulihan hilang, masuk dengan authenticator lalu buat
          ulang kode setelah autentikasi ulang. Bila authenticator dan seluruh kode hilang, hubungi
          dukungan untuk proses pemulihan terpisah.
        </p>
      </Card>
    </div>
  );
}
