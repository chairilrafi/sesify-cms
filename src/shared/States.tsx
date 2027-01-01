import { clsx } from "clsx";
import * as React from "react";
import { twMerge } from "tailwind-merge";
import { Button } from "@/shared/Button";
import { Card } from "@/shared/Card";
import { StatePanel } from "@/shared/StatePanel";
import { classifyRequestError } from "@/shared/state-error";

export function EmptyState({
  title,
  hint,
  icon,
  action,
  className,
}: {
  title: string;
  hint?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <StatePanel
      kind="empty"
      title={title}
      description={hint}
      icon={icon}
      action={action}
      compact
      className={className}
    />
  );
}

export function LoadingState({ rows = 3, className }: { rows?: number; className?: string }) {
  return (
    <div
      className={twMerge(clsx("flex flex-col gap-2", className))}
      role="status"
      aria-label="Memuat data"
      aria-busy="true"
    >
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-9 rounded-full shimmer-bg"
          style={{ animationDelay: `${i * 90}ms` }}
        />
      ))}
    </div>
  );
}

export function ErrorState({
  title,
  hint,
  onRetry,
  className,
  error,
}: {
  title?: string;
  hint?: string;
  onRetry?: () => void;
  className?: string;
  error?: unknown;
}) {
  const [online, setOnline] = React.useState(
    () => typeof navigator === "undefined" || navigator.onLine,
  );
  React.useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  const state = React.useMemo(() => classifyRequestError(error, online), [error, online]);
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => {
    setNow(Date.now());
    const retryAt = state.retryAt;
    if (!retryAt || retryAt <= Date.now()) return;
    const timer = window.setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= retryAt) window.clearInterval(timer);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [state.retryAt]);
  const seconds = state.retryAt ? Math.max(0, Math.ceil((state.retryAt - now) / 1000)) : 0;
  return (
    <StatePanel
      kind={state.kind}
      title={title ?? state.title}
      description={hint ?? state.description}
      role="alert"
      compact
      className={className}
      action={
        onRetry && state.retryAllowed ? (
          <Button variant="secondary" onClick={onRetry} disabled={seconds > 0}>
            {seconds > 0 ? `Coba lagi dalam ${seconds} dtk` : "Coba lagi"}
          </Button>
        ) : undefined
      }
    />
  );
}

export function StatSkeleton() {
  return (
    <Card>
      <div className="flex flex-col gap-3">
        <div className="h-3 w-24 rounded-full shimmer-bg" />
        <div className="h-7 w-32 rounded-lg shimmer-bg" />
        <div className="h-2 w-20 rounded-full shimmer-bg" />
      </div>
    </Card>
  );
}
