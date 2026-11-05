export type NotificationApp = "APP" | "ADMIN";

export interface AppNotification {
  id: string;
  userId: string;
  app: NotificationApp;
  type: string;
  title: string;
  body: string;
  url: string | null;
  data: Record<string, unknown> | null;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationListQuery {
  page?: number;
  perPage?: number;
  unread?: boolean;
}

export interface NotificationListResponse {
  data: AppNotification[];
  total: number;
  unreadCount: number;
  page: number;
  perPage: number;
  totalPages: number;
}

export interface NotificationSettingsType {
  type: string;
  app: NotificationApp;
  label: string;
  description: string;
}

export interface NotificationSettings {
  mutedTypes: string[];
  quietHoursStart: string | null;
  quietHoursEnd: string | null;
  types: NotificationSettingsType[];
}

export interface UpdateNotificationSettingsInput {
  mutedTypes?: string[];
  quietHoursStart?: string | null;
  quietHoursEnd?: string | null;
}

export interface PushTestResult {
  devices: number;
  sent: number;
  removed: number;
  failed: number;
}

export type PushState = "unsupported" | "server-off" | "denied" | "default" | "enabled";
