/**
 * Qué puede cargar y ejecutar el navegador. Solo corren los scripts marcados con
 * `nonce`, un código distinto en cada visita que un script inyectado no conoce.
 * El navegador solo habla con la propia aplicación, nunca con Supabase.
 */
export function contentSecurityPolicy(nonce: string, development: boolean) {
  return [
    "default-src 'self'",
    // React usa eval en desarrollo para mostrar mejor los errores.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${development ? " 'unsafe-eval'" : ""}`,
    // Los estilos en línea los necesitan el gráfico y Next.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "connect-src 'self'",
    // El service worker que permite abrir la aplicación sin Internet.
    "worker-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}
