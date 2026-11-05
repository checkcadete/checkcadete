"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

import { useAuthStore } from "@/store/auth-store";
import { fetchCurrentUser } from "@/lib/auth/client";
import type { User } from "@/lib/auth/types";

export interface AuthHydratorProps {
  initialUser: User;
}

/** Intervalo mínimo entre revalidações do /auth/me ao voltar à janela. */
const REVALIDATE_MIN_INTERVAL_MS = 60_000;

/**
 * Hidrata a store Zustand com o utilizador já resolvido no servidor
 * (backoffice/layout.tsx), evitando um round-trip extra ao /auth/me no cliente.
 *
 * Depois mantém-na actualizada: ao voltar à janela/separador (focus ou visibilitychange),
 * no máximo uma vez por minuto, volta a pedir o /auth/me. Assim permissões concedidas ou
 * retiradas por um super admin aparecem sem recarregar a página, e quem perdeu o acesso
 * ao painel é mandado para o login.
 */
export function AuthHydrator({ initialUser }: AuthHydratorProps) {
  const router = useRouter();
  const hasHydrated = useRef(false);
  const lastCheckedAt = useRef(0);
  const inFlight = useRef(false);

  useEffect(() => {
    if (hasHydrated.current) return;
    hasHydrated.current = true;
    lastCheckedAt.current = Date.now();
    useAuthStore.getState().setUser(initialUser);
  }, [initialUser]);

  useEffect(() => {
    const revalidate = async () => {
      if (document.visibilityState !== "visible") return;
      if (inFlight.current) return;
      if (Date.now() - lastCheckedAt.current < REVALIDATE_MIN_INTERVAL_MS) return;
      // Logout em curso ou já feito: não ressuscitar a sessão
      if (useAuthStore.getState().status !== "authenticated") return;

      inFlight.current = true;
      lastCheckedAt.current = Date.now();
      try {
        // apiClient: em 401 renova a sessão uma vez; se o refresh falhar redirecciona
        // para /?error=session_expired.
        const { user } = await fetchCurrentUser();

        if (useAuthStore.getState().status !== "authenticated") return;

        if (!user.canAccessAdmin) {
          useAuthStore.getState().setUser(null);
          router.replace("/?error=forbidden");
          return;
        }

        useAuthStore.getState().setUser(user);
      } catch {
        // Rede/API em baixo: mantém o utilizador em cache e tenta na próxima vez
      } finally {
        inFlight.current = false;
      }
    };

    const handleFocus = () => void revalidate();

    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleFocus);
    return () => {
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleFocus);
    };
  }, [router]);

  return null;
}
