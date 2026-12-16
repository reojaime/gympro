"use client";

import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { useFormStatus } from "react-dom";

export function PageHeader({
  title,
  back,
  children,
}: {
  title: string;
  back?: { href: string; label: string };
  children?: ReactNode;
}) {
  return (
    <header className="flex flex-col gap-1">
      {back && (
        <Link href={back.href} className="-ml-1 flex min-h-10 items-center gap-1 text-sm text-muted">
          <ChevronLeft aria-hidden size={18} />
          {back.label}
        </Link>
      )}
      <h1 className="text-4xl leading-none font-bold break-words">{title}</h1>
      {children && <p className="text-muted">{children}</p>}
    </header>
  );
}

export function EmptyState({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="card flex flex-col items-center gap-2 border-dashed border-line px-6 py-10 text-center">
      <p className="text-lg font-semibold">{title}</p>
      <p className="text-sm text-muted">{children}</p>
    </div>
  );
}

/** Botón de formulario que se desactiva mientras se envía (evita dobles toques). */
export function ActionButton({
  className = "btn",
  disabled,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  const { pending } = useFormStatus();
  return <button type="submit" {...props} disabled={disabled || pending} className={className} />;
}
