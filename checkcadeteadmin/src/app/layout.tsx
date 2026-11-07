import "@/assets/styles/globals.css";
import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";

const inter = Inter({ subsets: ["latin"] });

// A landing (rota "/") não acompanha o tema: é a porta de entrada pública e
// tem identidade própria, sempre clara. A verificação do caminho é feita aqui,
// antes da primeira pintura, para não haver um flash escuro antes de corrigir.
// A navegação do lado do cliente para "/" (o logout) é tratada em page.tsx.
const THEME_INIT_SCRIPT = `(function(){try{var d=document.documentElement;if(location.pathname==='/'){d.classList.remove('dark');return}var t=localStorage.getItem('checkcadete-theme');if(t==='dark'||(!t&&matchMedia('(prefers-color-scheme:dark)').matches)){d.classList.add('dark')}else{d.classList.remove('dark')}}catch(e){}})()`;

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_APP_URL || "https://admin.checkcadete.42luanda.com",
  ),
  title: {
    default: "CheckCadete Admin — Gestão e Operações do Campus 42 Luanda",
    template: "%s | CheckCadete Admin",
  },
  description:
    "Painel administrativo central do ecossistema CheckCadete para o campus 42 Luanda. Gestão integral de cadetes, controlo de refeições na cantina, eventos e presenças via QR Code, monitorização do ritmo Pace, feedback de visitas 42ping e lounge PlayStation.",
  applicationName: "CheckCadete Admin",
  authors: [{ name: "42 Luanda", url: "https://42luanda.com" }, { name: "Equipa CheckCadete" }],
  generator: "Next.js",
  keywords: [
    "CheckCadete",
    "CheckCadete Admin",
    "42 Luanda",
    "42 Network",
    "Backoffice Escolar",
    "Gestão de Cadetes",
    "Eventos Campus",
    "Refeições Cantina",
    "Ritmo Pace",
    "42ping",
    "PlayStation Lounge",
    "Angola",
    "Luanda",
  ],
  referrer: "origin-when-cross-origin",
  creator: "CheckCadete & 42 Luanda",
  publisher: "42 Luanda",
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "pt_AO",
    url: "/",
    siteName: "CheckCadete Admin",
    title: "CheckCadete Admin — Gestão e Operações do Campus 42 Luanda",
    description:
      "Plataforma administrativa para gestão e operações do campus 42 Luanda. Monitorização de cadetes, eventos, refeições, ritmo pace e feedback.",
  },
  twitter: {
    card: "summary_large_image",
    title: "CheckCadete Admin — Gestão e Operações do Campus 42 Luanda",
    description:
      "Plataforma administrativa para gestão e operações do campus 42 Luanda: cadetes, refeições, eventos e métricas de desempenho.",
    creator: "@42Luanda",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  category: "management",
  // Logótipo do CheckCadete Admin (public/favicon). O manifest PWA vem de app/manifest.ts.
  icons: {
    icon: [
      { url: "/favicon/favicon.ico", sizes: "any" },
      { url: "/favicon/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      { url: "/favicon/android-chrome-192x192.png", sizes: "192x192", type: "image/png" },
    ],
    shortcut: "/favicon/favicon.ico",
    apple: [{ url: "/favicon/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  appleWebApp: {
    capable: true,
    title: "CC Admin",
    statusBarStyle: "black-translucent",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#14E8C4" },
    { media: "(prefers-color-scheme: dark)", color: "#1B0B3F" },
  ],
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt" className={`${inter.className} h-full`} suppressHydrationWarning>
      <head>
        {/* <script> simples em vez de `next/script`: com `beforeInteractive` o
            React acaba por criar o elemento outra vez do lado do cliente, e aí
            avisa que scripts dentro de componentes nunca chegam a correr
            ("Encountered a script tag while rendering React component"). Em
            texto directo o script vai no HTML do servidor, corre antes da
            primeira pintura — que é todo o objectivo — e a hidratação limita-se
            a reaproveitar o nó que já existe. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col antialiased">{children}</body>
    </html>
  );
}
