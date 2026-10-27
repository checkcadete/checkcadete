import { ENV } from "@/shared/utils/env.utils";
import axios, { AxiosError, AxiosInstance, AxiosRequestConfig, AxiosResponse } from "axios";

// ─── Singleton de "está a fazer refresh?" ───────────────────────────────────
// Evita que múltiplas requests a falhar em simultâneo disparem vários refreshes.
let isRefreshing = false;
let refreshSubscribers: Array<(ok: boolean) => void> = [];

function onRefreshComplete(ok: boolean) {
  refreshSubscribers.forEach((cb) => cb(ok));
  refreshSubscribers = [];
}

/** Chamado por qualquer request 401 enquanto o refresh ainda está a correr. */
function subscribeToRefresh(): Promise<boolean> {
  return new Promise((resolve) => {
    refreshSubscribers.push(resolve);
  });
}

// ─── Axios instance ─────────────────────────────────────────────────────────
export const api: AxiosInstance = axios.create({
  baseURL: ENV.API_URL,
  timeout: 30000,
  headers: {
    "Content-Type": "application/json",
    Accept: "application/json",
  },
  // Os tokens são cookies HttpOnly — o browser envia-os automaticamente.
  withCredentials: true,
});

// ─── Request interceptor ─────────────────────────────────────────────────────
api.interceptors.request.use(
  (config) => {
    // Normaliza a URL para evitar duplicação de /api/v1
    if (config.url && config.baseURL) {
      if (config.baseURL.endsWith("/api/v1") && config.url.startsWith("/api/v1/")) {
        config.url = config.url.replace(/^\/api\/v1/, "");
      } else if (config.baseURL.endsWith("/api/v1") && config.url === "/api/v1") {
        config.url = "/";
      }
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// ─── Response interceptor — Refresh automático ──────────────────────────────
api.interceptors.response.use(
  (response: AxiosResponse) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as AxiosRequestConfig & { _retry?: boolean };

    const is401 = error.response?.status === 401;
    const isRefreshEndpoint = originalRequest?.url?.includes("/auth/refresh");
    const alreadyRetried = originalRequest?._retry;

    // Se NÃO for 401, ou se for a própria request de refresh, ou se já foi retried → rejeita
    if (!is401 || isRefreshEndpoint || alreadyRetried) {
      // Se o refresh falhou (401 no /auth/refresh), a sessão expirou de vez —
      // despacha um evento global para o AuthContext limpar o estado.
      if (is401 && isRefreshEndpoint) {
        window.dispatchEvent(new Event("auth:session-expired"));
      }
      return Promise.reject(error);
    }

    // Marca a request original para não entrar em loop
    originalRequest._retry = true;

    if (isRefreshing) {
      // Outra request já está a tratar do refresh — espera pelo resultado
      const ok = await subscribeToRefresh();
      if (ok) {
        return api(originalRequest);
      }
      return Promise.reject(error);
    }

    // Inicia o refresh
    isRefreshing = true;
    try {
      await api.post("/auth/refresh");
      isRefreshing = false;
      onRefreshComplete(true);
      // Repete a request original com os novos cookies
      return api(originalRequest);
    } catch (refreshError) {
      isRefreshing = false;
      onRefreshComplete(false);

      const pathname = window.location.pathname;
      const isAuthEntryPage = pathname === "/" || pathname.startsWith("/auth");

      // Não disparar redirect em loop na página de login / callback.
      if (!isAuthEntryPage) {
        // Refresh falhou — sessão expirada definitivamente
        window.dispatchEvent(new Event("auth:session-expired"));
      }
      return Promise.reject(refreshError);
    }
  }
);

export default api;