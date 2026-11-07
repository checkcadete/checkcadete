import type { NextConfig } from "next";

// URL do backend para "rewrites" (proxy no servidor Next).
// Quando NEXT_PUBLIC_API_URL está vazio, o browser usa URLs relativas (/api/v1)
// e o Next reencaminha os pedidos para o backend — permite testar no telemóvel
// com um único túnel ngrok (o telemóvel só precisa de alcançar o frontend).
const API_URL = process.env.API_URL || "http://localhost:3000";
// MinIO na rede interna do Docker. A API devolve links "/storage/<bucket>/..."
// (STORAGE_PUBLIC_URL) e este proxy entrega-os ao MinIO, que não é público.
const STORAGE_INTERNAL_URL = process.env.STORAGE_INTERNAL_URL || "http://minio:9000";

const nextConfig: NextConfig = {
  output: "standalone", // Required for Docker deployment
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "cdn.intra.42.fr",
      },
    ],
  },
  async rewrites() {
    return [
      // Os browsers pedem /favicon.ico na raiz; o ficheiro vive em public/favicon.
      {
        source: "/favicon.ico",
        destination: "/favicon/favicon.ico",
      },
      {
        source: "/api/v1/:path*",
        destination: `${API_URL}/api/v1/:path*`,
      },
      {
        source: "/storage/:path*",
        destination: `${STORAGE_INTERNAL_URL}/:path*`,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
        ],
      },
    ];
  },
};

export default nextConfig;
