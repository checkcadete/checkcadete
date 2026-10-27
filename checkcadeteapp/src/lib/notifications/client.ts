import api from "@/shared/utils/apiClient.util";
import { ENV } from "@/shared/utils/env.utils";
import type {
  AppNotification,
  NotificationListQuery,
  NotificationListResponse,
  NotificationSettings,
  UpdateNotificationSettingsInput,
} from "./types";

const APP_ID = "APP";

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
  query: NotificationListQuery = {}
): Promise<NotificationListResponse> {
  const params: Record<string, string> = { app: APP_ID };
  if (query.page) params.page = String(query.page);
  if (query.perPage) params.perPage = String(query.perPage);
  if (query.unread) params.unread = "true";

  const res = await api.get<RawNotificationListApiResponse>(
    "/notifications",
    { params }
  );
  const body = res.data;
  return {
    data: Array.isArray(body?.data) ? body.data : [],
    total: body?.pagination?.total ?? (Array.isArray(body?.data) ? body.data.length : 0),
    unreadCount: typeof body?.unreadCount === "number" ? body.unreadCount : 0,
    page: body?.pagination?.page ?? 1,
    perPage: body?.pagination?.perPage ?? 25,
    totalPages: body?.pagination?.totalPages ?? 1,
  };
}

export async function fetchUnreadCount(): Promise<number> {
  const res = await api.get<{ success: boolean; data: { unreadCount: number } }>(
    "/notifications/unread-count",
    { params: { app: APP_ID } }
  );
  return res.data.data.unreadCount;
}

export async function markNotificationRead(id: string): Promise<void> {
  await api.post(`/notifications/${encodeURIComponent(id)}/read`);
}

export async function markAllNotificationsRead(): Promise<number> {
  const res = await api.post<{ success: boolean; data: { marked: number } }>(
    "/notifications/read-all",
    { app: APP_ID }
  );
  return res.data.data.marked;
}

export async function fetchNotificationSettings(): Promise<NotificationSettings> {
  const res = await api.get<{ success: boolean; data: NotificationSettings }>(
    "/notifications/settings"
  );
  return res.data.data;
}

export async function updateNotificationSettings(
  dto: UpdateNotificationSettingsInput
): Promise<void> {
  await api.put("/notifications/settings", dto);
}

export async function sendTestPush(): Promise<void> {
  await api.post("/notifications/push/test", { app: APP_ID });
}

/**
 * Cria a ligação SSE com /notifications/stream?app=APP
 * Retorna uma função de limpeza para fechar a ligação.
 */
export function subscribeToNotificationsStream(
  onNotification: (notification: AppNotification) => void,
  onError?: (err: Event) => void
): () => void {
  if (typeof window === "undefined" || !("EventSource" in window)) {
    return () => {};
  }

  // Se ENV.API_URL terminar com /api/v1, usa-o directamente
  const base = ENV.API_URL.replace(/\/+$/, "");
  const streamUrl = `${base}/notifications/stream?app=${APP_ID}`;
  const source = new EventSource(streamUrl, { withCredentials: true });

  source.addEventListener("notification", (e: MessageEvent) => {
    try {
      const data: AppNotification = JSON.parse(e.data);
      onNotification(data);
    } catch (err) {
      console.warn("Failed to parse incoming notification SSE in app:", err);
    }
  });

  source.onerror = (err) => {
    onError?.(err);
  };

  return () => {
    source.close();
  };
}
