import Link from "next/link";

export default function NotFound() {
  return (
    <div className="card flex flex-col gap-3 p-5">
      <h1 className="text-xl font-bold">No encontrado</h1>
      <p className="text-sm text-muted">Esto no existe, se ha eliminado o no es de tu cuenta.</p>
      <Link href="/inicio" className="btn btn-primary">
        Ir al inicio
      </Link>
    </div>
  );
}
