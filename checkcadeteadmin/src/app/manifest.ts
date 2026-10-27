import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "CheckCadete Admin — 42 Luanda",
    short_name: "CheckCadete",
    description: "Painel administrativo central para gestão e operações do campus 42 Luanda.",
    start_url: "/",
    display: "standalone",
    background_color: "#1B0B3F",
    theme_color: "#14E8C4",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "/icons/icon-512-maskable.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
