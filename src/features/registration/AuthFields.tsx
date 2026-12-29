import * as React from "react";
import { Field, Input } from "@/shared/Input";
export function PasswordStrength({ value }: { value: string }) {
  const checks = [
    value.length >= 8,
    /[A-Z]/.test(value),
    /\d|[^A-Za-z0-9]/.test(value),
    value.length >= 12,
  ];
  const score = checks.filter(Boolean).length;
  return (
    <>
      <div aria-hidden="true" className="auth-meter" data-strength={score}>
        {[0, 1, 2, 3].map((i) => (
          <span key={i} data-active={value.length > 0 && i < score} />
        ))}
      </div>
      <div className="auth-meter-hints">
        <strong>
          {value ? ["Lemah", "Cukup", "Baik", "Kuat ✓"][Math.max(0, score - 1)] : "Kekuatan sandi"}
        </strong>
        <span>{checks[0] ? "✓" : "○"} 8+ karakter</span>
        <span>{checks[1] ? "✓" : "○"} Huruf besar</span>
        <span>{checks[2] ? "✓" : "○"} Angka/Simbol</span>
      </div>
    </>
  );
}
export function PasswordField({
  value,
  onChange,
  label = "Kata Sandi",
  meter = true,
}: {
  value: string;
  onChange: (v: string) => void;
  label?: string;
  meter?: boolean;
}) {
  const [show, setShow] = React.useState(false);
  const id = React.useId();
  return (
    <Field label={label} htmlFor={id} required>
      <div className="relative">
        <Input
          id={id}
          type={show ? "text" : "password"}
          required
          minLength={8}
          value={value}
          autoComplete="new-password"
          onChange={(e) => onChange(e.target.value)}
          placeholder="Minimal 8 karakter"
          className="!pr-24"
        />
        <button
          type="button"
          className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-semibold"
          aria-pressed={show}
          onClick={() => setShow((v) => !v)}
        >
          {show ? "Sembunyikan" : "Tampilkan"}
        </button>
      </div>
      {meter ? <PasswordStrength value={value} /> : null}
    </Field>
  );
}
export function OtpInput({
  value,
  onChange,
  disabled = false,
}: {
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
}) {
  const refs = React.useRef<(HTMLInputElement | null)[]>([]);
  const digits = Array.from({ length: 6 }, (_, i) => value[i]?.trim() ?? "");
  function fill(text: string, start: number) {
    const entered = text.replace(/\D/g, "").slice(0, 6 - start);
    if (!entered) return;
    const next = [...digits];
    for (let j = 0; j < entered.length; j++) next[start + j] = entered[j];
    onChange(
      next
        .map((d) => d || " ")
        .join("")
        .trimEnd(),
    );
    refs.current[Math.min(5, start + entered.length)]?.focus();
  }
  return (
    <fieldset className="auth-otp" aria-label="Kode verifikasi 6 digit">
      {digits.map((digit, i) => (
        <Input
          key={i}
          ref={(node) => {
            refs.current[i] = node;
          }}
          aria-label={`Digit ${i + 1}`}
          type="text"
          inputMode="numeric"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          maxLength={6}
          disabled={disabled}
          value={digit}
          onChange={(e) => {
            const text = e.target.value.replace(/\D/g, "");
            if (text) fill(text, i);
            else {
              const next = [...digits];
              next[i] = "";
              onChange(
                next
                  .map((d) => d || " ")
                  .join("")
                  .trimEnd(),
              );
            }
          }}
          onPaste={(e) => {
            e.preventDefault();
            fill(e.clipboardData.getData("text"), i);
          }}
          onFocus={(e) => e.target.select()}
          onKeyDown={(e) => {
            if (e.key === "Backspace") {
              e.preventDefault();
              const next = [...digits];
              if (next[i]) next[i] = "";
              else if (i > 0) {
                next[i - 1] = "";
                refs.current[i - 1]?.focus();
              }
              onChange(
                next
                  .map((d) => d || " ")
                  .join("")
                  .trimEnd(),
              );
            }
            if (e.key === "ArrowLeft") refs.current[Math.max(0, i - 1)]?.focus();
            if (e.key === "ArrowRight") refs.current[Math.min(5, i + 1)]?.focus();
          }}
        />
      ))}
    </fieldset>
  );
}
