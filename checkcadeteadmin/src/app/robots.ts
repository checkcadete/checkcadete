import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://admin.checkcadete.42luanda.com";

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/", "/auth/callback", "/auth/intra/callback"],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
