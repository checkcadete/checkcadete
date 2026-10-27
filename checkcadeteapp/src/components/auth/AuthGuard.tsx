"use client";

import React, { useEffect } from "react";
import { useAuth } from "@/shared/hooks/useAuth";
import { useI18n } from "@/shared/i18n/I18nProvider";

/**
 * Protege as rotas do cadet.
 * — Enquanto a sessão está a carregar: mostra um spinner
 * — Se não houver session após o load: redireciona para /
 */
export function AuthGuard({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const { t } = useI18n();

  useEffect(() => {
    if (!loading && !user) {
      window.location.href = "/";
    }
  }, [loading, user]);

  // A carregar — spinner centralizado
  if (loading) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-lavender/10">
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 rounded-full border-2 border-lavender border-t-purple animate-spin" />
          <p className="text-xs font-bold uppercase tracking-widest text-gray/70">
            {t("A verificar sessão...")}
          </p>
        </div>
      </div>
    );
  }

  // Sem utilizador — não renderiza nada enquanto o redirect acontece
  if (!user) {
    return null;
  }

  return <>{children}</>;
}
