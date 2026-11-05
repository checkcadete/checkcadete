import { ApiError, parseApiError } from "./errors";

const API_PREFIX = "/api/v1";

export interface ApiClientOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  /** Evita o retry automático de refresh — usado internamente para não entrar em loop. */
  skipAuthRetry?: boolean;
  /** "blob" para respostas binárias (PDF). Por omissão o corpo é lido como JSON. */
  responseType?: "json" | "blob";
}

async function performRequest<T>(path: string, options: ApiClientOptions): Promise<T> {
  const { body, headers } = options;

  // O browser fala sempre com o mesmo domínio do painel. O rewrite do Next
  // encaminha /api/v1 para o backend e preserva os cookies httpOnly da sessão.
  // Chamar a API directamente fazia os cookies ficarem noutro domínio em
  // deploys/túneis e todos os pedidos protegidos terminavam em 401.
  const url = `${API_PREFIX}${path}`;

  // FormData bodies (uploads) must keep the browser-generated multipart
  // boundary in Content-Type — setting it manually or JSON-stringifying
  // the body would break the request.
  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;

  const response = await fetch(url, {
    method: options.method,
    signal: options.signal,
    credentials: "include",
    headers: {
      ...(body !== undefined && !isFormData ? { "Content-Type": "application/json" } : {}),
      ...headers,
    },
    body: body === undefined ? undefined : isFormData ? (body as FormData) : JSON.stringify(body),
  });

  if (!response.ok) {
    throw await parseApiError(response);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  if (options.responseType === "blob") {
    return (await response.blob()) as T;
  }

  return (await response.json()) as T;
}

// Mutex para evitar concorrência no refresh token (Refresh Token Race Condition / Stampede).
// Garante que múltiplas chamadas simultâneas aguardam o mesmo pedido de refresh.
// "unauthorized" = a API recusou o refresh_token (sessão terminada); "failed" = rede/servidor.
type RefreshOutcome = "ok" | "unauthorized" | "failed";
let activeRefreshPromise: Promise<RefreshOutcome> | null = null;

function refreshSessionOnce(): Promise<RefreshOutcome> {
  if (activeRefreshPromise) {
    return activeRefreshPromise;
  }

  activeRefreshPromise = (async (): Promise<RefreshOutcome> => {
    try {
      await performRequest("/auth/refresh", { method: "POST", skipAuthRetry: true });
      return "ok";
    } catch (error) {
      return error instanceof ApiError && (error.status === 401 || error.status === 403)
        ? "unauthorized"
        : "failed";
    } finally {
      activeRefreshPromise = null;
    }
  })();

  return activeRefreshPromise;
}

async function requestTokenRefresh(): Promise<boolean> {
  return (await refreshSessionOnce()) === "ok";
}

/**
 * Confirma que a sessão continua válida, renovando-a (refresh partilhado/deduplicado) se o
 * access token tiver expirado. Para ligações que não passam pelo apiClient (EventSource):
 * - "valid"   → pode (re)ligar;
 * - "expired" → a sessão acabou; não insistir;
 * - "unreachable" → API indisponível ou erro de rede; tentar mais tarde.
 */
export async function ensureSession(): Promise<"valid" | "expired" | "unreachable"> {
  try {
    await performRequest("/auth/me", { skipAuthRetry: true });
    return "valid";
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) {
      return "unreachable";
    }
  }

  const outcome = await refreshSessionOnce();
  return outcome === "ok" ? "valid" : outcome === "unauthorized" ? "expired" : "unreachable";
}

/**
 * Cliente HTTP genérico para uso em Client Components.
 * Em 401 (fora dos pedidos de auth), renova a sessão uma vez via /auth/refresh
 * com deduplicação de concorrência e repete o pedido original antes de desistir.
 */
export async function apiClient<T>(path: string, options: ApiClientOptions = {}): Promise<T> {
  try {
    return await performRequest<T>(path, options);
  } catch (error) {
    const shouldRetry = error instanceof ApiError && error.status === 401 && !options.skipAuthRetry;

    if (!shouldRetry) {
      throw error;
    }

    const refreshSuccess = await requestTokenRefresh();

    if (!refreshSuccess) {
      // Se o refresh falhar no browser, redireciona para login informando que a sessão expirou.
      if (typeof window !== "undefined" && !options.skipAuthRetry) {
        window.location.href = "/?error=session_expired";
      }
      throw error; // Propaga o 401 original.
    }

    return performRequest<T>(path, options);
  }
}
