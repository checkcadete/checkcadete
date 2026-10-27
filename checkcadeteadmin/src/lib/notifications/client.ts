import { apiClient } from "@/lib/http/client";
import type {
  AppNotification,
  NotificationListQuery,
  NotificationListResponse,
  NotificationSettings,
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
    perPage: res?.pagination?.perPage ?? 25,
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

export async function updateNotificationSettings(
  dto: UpdateNotificationSettingsInput,
): Promise<void> {
  await apiClient<void>("/notifications/settings", {
    method: "PUT",
    body: dto,
  });
}

export async function sendTestPush(): Promise<void> {
  await apiClient<void>("/notifications/push/test", {
    method: "POST",
    body: { app: APP_ID },
  });
}

/**
 * Cria a ligação SSE com /api/v1/notifications/stream?app=ADMIN
 * Retorna uma função de limpeza para fechar a ligação.
 */
export function subscribeToNotificationsStream(
  onNotification: (notification: AppNotification) => void,
  onError?: (err: Event) => void,
): () => void {
  if (typeof window === "undefined" || !("EventSource" in window)) {
    return () => {};
  }

  const streamUrl = `/api/v1/notifications/stream?app=${APP_ID}`;
  const source = new EventSource(streamUrl, { withCredentials: true });

  source.addEventListener("notification", (e: MessageEvent) => {
    try {
      const data: AppNotification = JSON.parse(e.data);
      onNotification(data);
    } catch (err) {
      console.warn("Failed to parse incoming notification SSE:", err);
    }
  });

  source.onerror = (err) => {
    onError?.(err);
  };

  return () => {
    source.close();
  };
}
