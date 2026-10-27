import { apiClient } from "../http/client";
import type { User } from "./types";

/**
 * URL para navegação real do browser (redirect OAuth) — não é um fetch.
 * Usa sempre o proxy do Next para que os cookies da sessão pertençam ao
 * domínio do painel, tal como os pedidos autenticados do browser.
 */
export function getAdminLoginUrl(): string {
  return "/api/v1/auth/admin/login";
}

export function fetchCurrentUser(): Promise<{ user: User }> {
  return apiClient<{ user: User }>("/auth/me");
}

export function logout(): Promise<void> {
  return apiClient<void>("/auth/logout", { method: "POST", skipAuthRetry: true });
}
