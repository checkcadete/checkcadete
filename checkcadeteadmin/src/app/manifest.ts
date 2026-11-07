import type { MetadataRoute } from "next";

// Ícones em public/favicon (logótipo do CheckCadete Admin).
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "CheckCadete Admin — 42 Luanda",
    short_name: "CC Admin",
    description: "Painel administrativo central para gestão e operações do campus 42 Luanda.",
    lang: "pt-AO",
    dir: "ltr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "any",
    // Fundo azul-noite do próprio ícone: o ecrã de arranque fica sem costuras.
    background_color: "#010B2B",
    theme_color: "#1B0B3F",
    categories: ["education", "productivity", "business"],
    icons: [
      {
        src: "/favicon/android-chrome-192x192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/favicon/android-chrome-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        // Fundo cheio e logótipo dentro da zona segura: o Android recorta-o
        // em círculo ou "squircle" sem cortar o desenho.
        src: "/favicon/maskable-icon-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
