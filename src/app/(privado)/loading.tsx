export default function Loading() {
  return (
    <div role="status" className="flex flex-col gap-3">
      <span className="sr-only">Cargando…</span>
      <div className="h-9 w-40 animate-pulse rounded-lg bg-surface" />
      <div className="card h-20 animate-pulse" />
      <div className="card h-20 animate-pulse" />
    </div>
  );
}
