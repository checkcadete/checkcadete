import { create } from "zustand";

import { logout as logoutRequest } from "../lib/auth/client";
import type { User } from "../lib/auth/types";
import { disablePush, syncPush } from "../lib/notifications/push";

type AuthStatus = "idle" | "authenticated" | "unauthenticated";

interface AuthState {
  user: User | null;
  status: AuthStatus;
  setUser: (user: User | null) => void;
  logout: () => Promise<void>;
}

/**
 * Store client-only (singleton do módulo). Não é persistida: o cookie httpOnly
 * é a fonte de verdade da sessão, esta store é apenas um cache em memória.
 */
export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  status: "idle",
  setUser: (user) => {
    const previousId = get().user?.id;
    set({ user, status: user ? "authenticated" : "unauthenticated" });
    // Só sincroniza o push quando entra (ou muda) o utilizador; as revalidações periódicas
    // do AuthHydrator voltam a chamar setUser com o mesmo utilizador.
    if (user && user.id !== previousId && typeof window !== "undefined") {
      void syncPush();
    }
  },
  logout: async () => {
    try {
      await disablePush();
      await logoutRequest();
    } finally {
      set({ user: null, status: "unauthenticated" });
    }
  },
}));
