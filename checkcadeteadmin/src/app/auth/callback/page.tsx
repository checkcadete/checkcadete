import { redirect } from "next/navigation";

import { fetchCurrentUserServer } from "@/lib/auth/server";
import { isAdminRole, type User } from "@/lib/auth/types";
import { ApiError } from "@/lib/http/errors";

export interface AuthCallbackPageProps {
  searchParams: Promise<{ error?: string | string[] }>;
}

export default async function AuthCallbackPage({ searchParams }: AuthCallbackPageProps) {
  const { error } = await searchParams;

  // O backend já resolveu que o login falhou (state/code inválido ou role não autorizada)
  // e nos mandou o motivo — não há sessão para verificar, só repassar para o login.
  if (error) {
    redirect(`/?error=${encodeURIComponent(Array.isArray(error) ? error[0] : error)}`);
  }

  let user: User | null;

  try {
    user = await fetchCurrentUserServer();
  } catch (cause) {
    // Uma conta de estudante pode receber 403 antes de a sessão estar disponível
    // para /auth/me. Convertemos a resposta da API numa mensagem de interface.
    if (cause instanceof ApiError && cause.status === 403) {
      redirect("/?error=forbidden");
    }

    redirect("/?error=auth");
  }

  if (!user) {
    redirect("/?error=auth");
  }

  if (!isAdminRole(user.role) && !user.canAccessAdmin) {
    redirect("/?error=forbidden");
  }

  redirect("/backoffice");
}
