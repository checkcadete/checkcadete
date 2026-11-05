import { apiClient, ensureSession } from "@/lib/http/client";
import type {
  AppNotification,
  NotificationListQuery,
  NotificationListResponse,
  NotificationSettings,
  PushTestResult,
  UpdateNotificationSettingsInput,
} from "./types";

const APP_ID = "ADMIN";

interface RawNotificationListApiResponse {
  success: boolean;
  data: AppNotification[];
  unreadCount: number;
  pagination?: {
    page: number;
    perPage: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
  };
}

export async function fetchNotifications(
  query: NotificationListQuery = {},
): Promise<NotificationListResponse> {
  const params = new URLSearchParams();
  params.set("app", APP_ID);
  if (query.page) params.set("page", String(query.page));
  if (query.perPage) params.set("perPage", String(query.perPage));
  if (query.unread) params.set("unread", "true");

  const res = await apiClient<RawNotificationListApiResponse>(
    `/notifications?${params.toString()}`,
  );
  return {
    data: Array.isArray(res?.data) ? res.data : [],
    total: res?.pagination?.total ?? (Array.isArray(res?.data) ? res.data.length : 0),
    unreadCount: typeof res?.unreadCount === "number" ? res.unreadCount : 0,
    page: res?.pagination?.page ?? 1,
    perPage: res?.pagination?.perPage ?? query.perPage ?? 20,
    totalPages: res?.pagination?.totalPages ?? 1,
  };
}

export async function fetchUnreadCount(): Promise<number> {
  const res = await apiClient<{ success: boolean; data: { unreadCount: number } }>(
    `/notifications/unread-count?app=${APP_ID}`,
  );
  return res.data.unreadCount;
}

export async function markNotificationRead(id: string): Promise<void> {
  await apiClient<void>(`/notifications/${encodeURIComponent(id)}/read`, {
    method: "POST",
  });
}

export async function markAllNotificationsRead(): Promise<number> {
  const res = await apiClient<{ success: boolean; data: { marked: number } }>(
    "/notifications/read-all",
    {
      method: "POST",
      body: { app: APP_ID },
    },
  );
  return res.data.marked;
}

export async function fetchNotificationSettings(): Promise<NotificationSettings> {
  const res = await apiClient<{ success: boolean; data: NotificationSettings }>(
    "/notifications/settings",
  );
  return res.data;
}

/** Devolve a mensagem da API ("Preferências guardadas."). */
export async function updateNotificationSettings(
  dto: UpdateNotificationSettingsInput,
): Promise<string | undefined> {
  const res = await apiClient<{ success: boolean; message?: string }>("/notifications/settings", {
    method: "PUT",
    body: dto,
  });
  return res?.message;
}

/** Resultado do envio por dispositivo registado (enviados, removidos por já não existirem, falhados). */
export async function sendTestPush(): Promise<PushTestResult> {
  const res = await apiClient<{ success: boolean; data: PushTestResult }>(
    "/notifications/push/test",
    {
      method: "POST",
      body: { app: APP_ID },
    },
  );
  return res.data;
}

const STREAM_RETRY_BASE_MS = 1_000;
const STREAM_RETRY_MAX_MS = 30_000;

export interface NotificationsStreamOptions {
  /** Cada falha/fecho da ligação (inclui o fecho normal quando o access token expira). */
  onError?: (err: Event) => void;
  /** A sessão terminou (o refresh foi recusado): o stream pára e não volta a ligar. */
  onSessionExpired?: () => void;
  /** A ligação voltou depois de uma falha — útil para recuperar o que chegou entretanto. */
  onReconnect?: () => void;
}

/**
 * Cria a ligação SSE com /api/v1/notifications/stream?app=ADMIN e mantém-na viva.
 *
 * O EventSource não renova a sessão: a API só autentica ao abrir a ligação e fecha-a quando
 * o access token (15 min) expira. Em qualquer erro fechamos a ligação, confirmamos/renovamos
 * a sessão com o refresh partilhado do cliente HTTP (ensureSession) e voltamos a ligar com
 * backoff exponencial. Pára quando a sessão acaba ou quando a função de limpeza é chamada
 * (desmontagem / logout).
 */
export function subscribeToNotificationsStream(
  onNotification: (notification: AppNotification) => void,
  options: NotificationsStreamOptions = {},
): () => void {
  if (typeof window === "undefined" || !("EventSource" in window)) {
    return () => {};
  }

  const streamUrl = `/api/v1/notifications/stream?app=${APP_ID}`;
  let source: EventSource | null = null;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  let failures = 0;
  let stopped = false;
  let hasConnected = false;

  const handleNotification = (e: MessageEvent) => {
    try {
      const data: AppNotification = JSON.parse(e.data);
      onNotification(data);
    } catch (err) {
      console.warn("Failed to parse incoming notification SSE:", err);
    }
  };

  const scheduleReconnect = () => {
    if (stopped) return;
    const backoff = Math.min(STREAM_RETRY_MAX_MS, STREAM_RETRY_BASE_MS * 2 ** failures);
    failures += 1;
    retryTimer = setTimeout(() => {
      retryTimer = null;
      void reconnect();
    }, backoff + Math.random() * 1_000);
  };

  const reconnect = async () => {
    if (stopped) return;
    const session = await ensureSession();
    if (stopped) return;

    if (session === "valid") {
      connect();
    } else if (session === "expired") {
      stopped = true;
      options.onSessionExpired?.();
    } else {
      scheduleReconnect();
    }
  };

  function connect() {
    if (stopped) return;
    const current = new EventSource(streamUrl, { withCredentials: true });
    source = current;

    current.onopen = () => {
      failures = 0;
      if (hasConnected) options.onReconnect?.();
      hasConnected = true;
    };
    current.addEventListener("notification", handleNotification);
    current.onerror = (err) => {
      // Fechamos já: sem isto o browser religava sozinho com o cookie expirado (401) e desistia.
      current.close();
      if (source === current) source = null;
      options.onError?.(err);
      scheduleReconnect();
    };
  }

  connect();

  return () => {
    stopped = true;
    if (retryTimer) clearTimeout(retryTimer);
    retryTimer = null;
    source?.close();
    source = null;
  };
}
