"use client";

import React, { createContext, useCallback, useEffect, useState } from "react";
import { User } from "@/shared/types/auth.types";
import { authService } from "@/shared/service/auth.service";
import { disablePush, syncPush } from "@/lib/notifications/push";

export interface AuthContextType {
    user: User | null;
    isAuthenticated: boolean;
    loading: boolean;
    login: () => void;
    adminLogin: () => void;
    logout: () => Promise<void>;
    refetchUser: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [user, setUser] = useState<User | null>(null);
    const [loading, setLoading] = useState<boolean>(true);

    const refetchUser = useCallback(async () => {
        try {
            setLoading(true);
            const data = await authService.me();
            setUser(data.user);
            if (data.user && typeof window !== "undefined") {
                void syncPush();
            }
        } catch {
            setUser(null);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        refetchUser();
    }, [refetchUser]);

    /**
     * O apiClient.util.ts despacha este evento quando o refresh_token expirou
     * ou foi revogado — a sessão terminou definitivamente.
     * Limpamos o state e redirecionamos para o login.
     */
    useEffect(() => {
        const handleSessionExpired = () => {
            setUser(null);
            setLoading(false);

            if (typeof window === "undefined") return;

            const pathname = window.location.pathname;
            const isAuthEntryPage = pathname === "/" || pathname.startsWith("/auth");

            // Evita loop infinito na página de login/callback: não faz redirect
            // para a raiz se já estamos na landing ou no fluxo OAuth.
            if (isAuthEntryPage) return;

            window.location.href = "/";
        };

        window.addEventListener("auth:session-expired", handleSessionExpired);
        return () => {
            window.removeEventListener("auth:session-expired", handleSessionExpired);
        };
    }, []);

    const login = () => {
        authService.login();
    };

    const adminLogin = () => {
        authService.adminLogin();
    };

    const logout = async () => {
        try {
            await disablePush();
            await authService.logout();
        } finally {
            setUser(null);
        }
    };

    return (
        <AuthContext.Provider
            value={{
                user,
                isAuthenticated: !!user,
                loading,
                login,
                adminLogin,
                logout,
                refetchUser,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
};
