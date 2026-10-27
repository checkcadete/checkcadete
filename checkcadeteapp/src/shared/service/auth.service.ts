import apiClient from "@/shared/utils/apiClient.util";
import { AuthResponse } from "@/shared/types/auth.types";
import { ENV } from "@/shared/utils/env.utils";

class AuthService {
    /**
     * Redireciona o utilizador para a rota de login do backend.
     * O backend vai gerar o state e redirecionar para a Intra 42.
     */
    login(): void {
        if (typeof window !== "undefined") {
            window.location.href = `${ENV.API_URL}/auth/login`;
        }
    }

    /**
     * Redireciona para o login de administração.
     */
    adminLogin(): void {
        if (typeof window !== "undefined") {
            window.location.href = `${ENV.API_URL}/auth/admin/login`;
        }
    }

    /**
     * Processa o callback da Intra, enviando o code e o state para o backend.
     * O backend irá definir os cookies HttpOnly com os tokens.
     */
    async callback(code: string, state: string): Promise<AuthResponse> {
        const response = await apiClient.get<AuthResponse>("/auth/intra/callback", {
            params: { code, state },
        });
        return response.data;
    }

    /**
     * Obtém os dados do utilizador atualmente autenticado (requer o cookie access_token).
     */
    async me(): Promise<AuthResponse> {
        const response = await apiClient.get<AuthResponse>("/auth/me");
        return response.data;
    }

    /**
     * Pede ao backend para renovar a sessão (requer o cookie refresh_token).
     * O backend definirá novos cookies.
     */
    async refresh(): Promise<AuthResponse> {
        const response = await apiClient.post<AuthResponse>("/auth/refresh");
        return response.data;
    }

    /**
     * Encerra a sessão, pedindo ao backend para limpar os cookies e invalidar o refresh_token.
     */
    async logout(): Promise<void> {
        await apiClient.post("/auth/logout");
        
        // Opcional: Redirecionar para a página principal após logout
        if (typeof window !== "undefined") {
            window.location.href = "/";
        }
    }
}

export const authService = new AuthService();