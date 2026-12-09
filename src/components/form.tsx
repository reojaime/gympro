import type { InputHTMLAttributes } from "react";

export function Field({
  label,
  ...props
}: { label: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="flex flex-col gap-2 text-sm font-medium">
      {label}
      <input
        {...props}
        className="h-12 rounded-lg border border-line bg-surface px-3 text-base text-text outline-none focus:border-accent focus:ring-2 focus:ring-accent/40"
      />
    </label>
  );
}

export function SubmitButton({ pending, children }: { pending: boolean; children: string }) {
  return (
    <button
      type="submit"
      disabled={pending}
      className="h-12 rounded-lg bg-accent font-semibold text-accent-text transition-opacity focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-60"
    >
      {pending ? "Un momento…" : children}
    </button>
  );
}

export function Feedback({ error, message }: { error?: string; message?: string }) {
  return (
    <div aria-live="polite">
      {error && <p className="text-sm text-danger">{error}</p>}
      {message && <p className="text-sm text-accent">{message}</p>}
    </div>
  );
}
