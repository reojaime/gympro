import type { InputHTMLAttributes } from "react";

export function Field({
  label,
  ...props
}: { label: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="flex flex-col gap-2 text-sm font-medium">
      {label}
      <input {...props} className="input" />
    </label>
  );
}

export function SubmitButton({ pending, children }: { pending: boolean; children: string }) {
  return (
    <button
      type="submit"
      disabled={pending}
      className="btn btn-primary"
    >
      {pending ? "Un momento…" : children}
    </button>
  );
}

export function Feedback({ error, message }: { error?: string; message?: string }) {
  return (
    <div aria-live="polite">
      {error && <p className="text-sm text-danger">{error}</p>}
      {message && <p className="text-sm text-accent-ink">{message}</p>}
    </div>
  );
}
