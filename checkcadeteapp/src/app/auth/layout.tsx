import type { Metadata } from "next";

// Callback OAuth da Intra: página técnica, não deve ser indexada.
export const metadata: Metadata = {
  title: "A autenticar",
  robots: { index: false, follow: false },
};

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return children;
}
