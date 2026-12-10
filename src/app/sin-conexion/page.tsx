import { OfflineScreen } from "@/features/offline/offline-screen";

export const metadata = { title: "Sin conexión" };

// Es la única página que se guarda para usarla sin Internet (public/sw.js).
// El servidor no pone en ella ningún dato: todo sale del propio dispositivo.
export default function OfflinePage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 pt-6 pb-28">
      <OfflineScreen />
    </main>
  );
}
