"use client";

export default function PrivateError({ reset }: { reset: () => void }) {
  return (
    <div role="alert" className="card flex flex-col gap-3 p-5">
      <h1 className="text-xl font-bold">No se ha podido completar</h1>
      <p className="text-sm text-muted">
        Comprueba tu conexión. Si estabas guardando algo, revisa si se guardó antes de repetirlo.
      </p>
      <button type="button" onClick={reset} className="btn btn-primary">
        Reintentar
      </button>
    </div>
  );
}
