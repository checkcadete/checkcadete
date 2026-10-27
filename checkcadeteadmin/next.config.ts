import type { NextConfig } from "next";

// URL do backend para "rewrites" (proxy no servidor Next).
// Quando NEXT_PUBLIC_API_URL está vazio, o browser usa URLs relativas (/api/v1)
// e o Next reencaminha os pedidos para o backend — permite testar no telemóvel
// com um único túnel ngrok (o telemóvel só precisa de alcançar o frontend).
const API_URL = process.env.API_URL || "http://localhost:3000";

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
      {
        source: "/api/v1/:path*",
        destination: `${API_URL}/api/v1/:path*`,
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
