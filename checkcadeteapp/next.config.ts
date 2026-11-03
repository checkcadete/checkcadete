import type { NextConfig } from "next";

const API_URL = process.env.API_URL || "http://localhost:3000";
// MinIO na rede interna do Docker. A API devolve links "/storage/<bucket>/..."
// (STORAGE_PUBLIC_URL) e este proxy entrega-os ao MinIO, que não é público.
const STORAGE_INTERNAL_URL = process.env.STORAGE_INTERNAL_URL || "http://minio:9000";

const nextConfig: NextConfig = {
  output: "standalone", // Required for Docker deployment
  async rewrites() {
    return [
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
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'cdn.intra.42.fr',
        pathname: '/**', // Permite qualquer caminho dentro deste domínio
      },
    ],
  },
};

export default nextConfig;
