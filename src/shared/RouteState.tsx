import { Link } from "@tanstack/react-router";
import { Button, buttonClass } from "@/shared/Button";
import { StatePanel } from "@/shared/StatePanel";

export function RouteErrorState({ reset }: { reset: () => void }) {
  return (
    <div className="mx-auto w-full max-w-xl p-6">
      <StatePanel
        kind="error"
        title="Halaman belum bisa ditampilkan"
        description="Terjadi kendala saat membuka halaman. Silakan coba lagi."
        role="alert"
        action={<Button onClick={reset}>Coba lagi</Button>}
      />
    </div>
  );
}

export function RouteNotFoundState() {
  return (
    <div className="mx-auto w-full max-w-xl p-6">
      <StatePanel
        kind="missing"
        title="Halaman tidak ditemukan"
        description="Halaman mungkin sudah dipindahkan atau tidak tersedia."
        action={
          <Link to="/" className={buttonClass()}>
            Ke dashboard
          </Link>
        }
      />
    </div>
  );
}
