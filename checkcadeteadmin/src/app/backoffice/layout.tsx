import React from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { AuthHydrator } from "@/components/auth/AuthHydrator";
import { fetchCurrentUserServer } from "@/lib/auth/server";

export const metadata: Metadata = {
  title: "Painel de Controlo",
  description:
    "Gestão operacional do campus 42 Luanda: cadetes, refeições, eventos e métricas de desempenho.",
};

export default async function BackofficeLayout({ children }: { children: React.ReactNode }) {
  const user = await fetchCurrentUserServer();

  if (!user) {
    redirect("/");
  }

  // A API decide quem entra no painel (STAFF/ADMIN da Intra ou super admin, mesmo estudante)
  if (!user.canAccessAdmin) {
    redirect("/?error=forbidden");
  }

  return (
    <>
      <AuthHydrator initialUser={user} />
      <DashboardLayout>{children}</DashboardLayout>
    </>
  );
}
