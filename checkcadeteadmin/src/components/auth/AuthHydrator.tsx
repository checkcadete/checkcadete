"use client";

import { useEffect, useRef } from "react";

import { useAuthStore } from "@/store/auth-store";
import type { User } from "@/lib/auth/types";

export interface AuthHydratorProps {
  initialUser: User;
}

/**
 * Hidrata a store Zustand com o utilizador já resolvido no servidor
 * (backoffice/layout.tsx), evitando um round-trip extra ao /auth/me no cliente.
 */
export function AuthHydrator({ initialUser }: AuthHydratorProps) {
  const hasHydrated = useRef(false);

  useEffect(() => {
    if (hasHydrated.current) return;
    hasHydrated.current = true;
    useAuthStore.getState().setUser(initialUser);
  }, [initialUser]);

  return null;
}
