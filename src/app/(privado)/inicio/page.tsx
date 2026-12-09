import { redirect } from "next/navigation";

// Destino tras iniciar sesión.
export default function HomePage() {
  redirect("/rutinas");
}
