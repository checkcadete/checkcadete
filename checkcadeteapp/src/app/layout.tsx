import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import "@/assets/styles/globals.css";
import { AuthProvider } from "@/shared/context/AuthContext";
import { QueryProvider } from "@/shared/providers/QueryProvider";
import { I18nProvider } from "@/shared/i18n/I18nProvider";
import { LOCALE_COOKIE, parseLocale } from "@/shared/i18n/config";

import { SITE } from "@/shared/config/site";

import { NotificationUrlListener } from "@/components/notifications/NotificationUrlListener";

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: {
    default: SITE.title,
    template: `%s | ${SITE.name}`,
  },
  description: SITE.description,
  applicationName: SITE.name,
  keywords: [...SITE.keywords],
  authors: [{ name: "42 Luanda" }],
  creator: "42 Luanda",
  publisher: "42 Luanda",
  alternates: {
    canonical: "/",
  },
  icons: {
    icon: [
      { url: "/favicon/favicon.ico", sizes: "any" },
      { url: "/favicon/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      { url: "/favicon/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon/android-chrome-192x192.png", sizes: "192x192", type: "image/png" },
      { url: "/favicon/android-chrome-512x512.png", sizes: "512x512", type: "image/png" },
    ],
    shortcut: "/favicon/favicon.ico",
    apple: [{ url: "/favicon/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  appleWebApp: {
    capable: true,
    title: SITE.name,
    statusBarStyle: "black-translucent",
  },
  formatDetection: {
    telephone: false,
  },
  openGraph: {
    type: "website",
    url: "/",
    siteName: SITE.name,
    title: SITE.title,
    description: SITE.description,
    locale: SITE.locale,
    alternateLocale: ["en_GB"],
  },
  twitter: {
    card: "summary_large_image",
    title: SITE.title,
    description: SITE.description,
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  themeColor: SITE.themeColor,
  width: "device-width",
  initialScale: 1,
};

// Dados estruturados (schema.org) para os motores de busca.
const jsonLd = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: SITE.name,
  url: SITE.url,
  description: SITE.description,
  applicationCategory: "EducationalApplication",
  operatingSystem: "Web",
  inLanguage: ["pt", "en"],
  image: `${SITE.url}${SITE.logo}`,
  offers: { "@type": "Offer", price: "0", priceCurrency: "AOA" },
  provider: {
    "@type": "EducationalOrganization",
    name: "42 Luanda",
    address: { "@type": "PostalAddress", addressLocality: "Luanda", addressCountry: "AO" },
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = parseLocale((await cookies()).get(LOCALE_COOKIE)?.value);

  return (
    <html
      lang={locale}
      className="h-full antialiased"
    >
      <body className="min-h-full flex flex-col">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
        />
        <I18nProvider initialLocale={locale}>
          <QueryProvider>
            <AuthProvider>
              <NotificationUrlListener />
              {children}
            </AuthProvider>
          </QueryProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
