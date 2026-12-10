import type { MetadataRoute } from "next";

/** Datos para instalar GYMPRO en el móvil o el PC. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "GYMPRO",
    short_name: "GYMPRO",
    description: "Registro de entrenamientos",
    lang: "es-ES",
    start_url: "/inicio",
    display: "standalone",
    background_color: "#0f1113",
    theme_color: "#0f1113",
    icons: [
      { src: "/iconos/icono-192.png", sizes: "192x192", type: "image/png" },
      { src: "/iconos/icono-512.png", sizes: "512x512", type: "image/png" },
      // El dibujo deja margen: el móvil puede recortarlo en círculo sin cortarlo.
      { src: "/iconos/icono-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
