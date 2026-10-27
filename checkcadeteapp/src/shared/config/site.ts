// Configuração central de SEO / identidade da app.
// NEXT_PUBLIC_SITE_URL deve apontar para o domínio público em produção
// (ex: https://checkcadete.42luanda.com); sem ela, URLs absolutas usam localhost.
export const SITE = Object.freeze({
  name: "CheckCadete",
  title: "CheckCadete | 42 Luanda",
  description:
    "CheckCadete é a app dos cadetes da 42 Luanda: presenças por QR code, refeições, eventos, PlayStation e muito mais, com login através da Intra 42.",
  url: (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3001").replace(/\/$/, ""),
  locale: "pt_AO",
  themeColor: "#1B0B3F",
  backgroundColor: "#ffffff",
  logo: "/CheckCadete-logotipo.png",
  keywords: [
    "CheckCadete",
    "42 Luanda",
    "Escola 42",
    "cadetes",
    "presenças",
    "QR code",
    "refeições",
    "eventos",
    "Intra 42",
    "Angola",
  ],
});
