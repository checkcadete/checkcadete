"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/ui/Icon";
import { Button } from "@/components/ui/Button";
import { Tooltip } from "@/components/ui/Tooltip";
import {
  fetchNotifications,
  fetchUnreadCount,
  markAllNotificationsRead,
  markNotificationRead,
  subscribeToNotificationsStream,
} from "@/lib/notifications/client";
import type { AppNotification } from "@/lib/notifications/types";
import { playNotificationTone } from "@/lib/sound";
import { useAuthStore } from "@/store/auth-store";

/** Formata data para relativo em português */
function formatTimeAgo(isoString: string): string {
  try {
    const diffMs = Date.now() - new Date(isoString).getTime();
    const diffSec = Math.floor(diffMs / 1000);
    const diffMin = Math.floor(diffSec / 60);
    const diffHours = Math.floor(diffMin / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffSec < 60) return "Agora mesmo";
    if (diffMin < 60) return `há ${diffMin} ${diffMin === 1 ? "min" : "min"}`;
    if (diffHours < 24) return `há ${diffHours} ${diffHours === 1 ? "hora" : "horas"}`;
    if (diffDays === 1) return "Ontem";
    if (diffDays < 7) return `há ${diffDays} dias`;
    return new Date(isoString).toLocaleDateString("pt-PT", {
      day: "2-digit",
      month: "2-digit",
      timeZone: "Africa/Luanda",
    });
  } catch {
    return "";
  }
}

/** Escolhe o ícone de acordo com o prefixo ou tipo da notificação */
function getNotificationIcon(type: string): string {
  if (type.startsWith("WS_")) return "Monitor";
  if (type.startsWith("PS_")) return "Gamepad2";
  if (type.startsWith("PACE_")) return "TrendingUp";
  if (type.startsWith("ACCOUNT_")) return "Shield";
  return "Bell";
}

export function NotificationBell() {
  const router = useRouter();
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<"all" | "unread">("all");
  const popoverRef = useRef<HTMLDivElement>(null);

  // Carrega contador de não lidas
  const refreshUnread = useCallback(async () => {
    try {
      const count = await fetchUnreadCount();
      setUnreadCount(count);
    } catch {
      // Ignorar falhas silenciosas de polling
    }
  }, []);

  // Carrega a lista quando o menu é aberto ou no filtro
  const loadNotifications = useCallback(async (unreadOnly = false) => {
    setIsLoading(true);
    try {
      const res = await fetchNotifications({
        page: 1,
        perPage: 25,
        unread: unreadOnly ? true : undefined,
      });
      setNotifications(Array.isArray(res?.data) ? res.data : []);
      if (typeof res?.unreadCount === "number") {
        setUnreadCount(res.unreadCount);
      }
    } catch (err) {
      console.warn("Failed to load notifications:", err);
      setNotifications([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Inicialização e sincronização periódica/ao voltar ao tab
  useEffect(() => {
    void refreshUnread();

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void refreshUnread();
      }
    };

    const handleExternalRead = (e: Event) => {
      const customEvent = e as CustomEvent<{ id: string }>;
      const id = customEvent.detail?.id;
      if (id) {
        setNotifications((prev) =>
          prev.map((n) => (n.id === id ? { ...n, readAt: new Date().toISOString() } : n)),
        );
      }
      void refreshUnread();
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("checkcadete:notification-read", handleExternalRead);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("checkcadete:notification-read", handleExternalRead);
    };
  }, [refreshUnread]);

  // Conexão em tempo real SSE — só com sessão iniciada; o logout muda o estado da store e
  // a limpeza do efeito fecha a ligação. Renovação da sessão e religação ficam no cliente.
  const isAuthenticated = useAuthStore((state) => state.status === "authenticated");

  useEffect(() => {
    if (!isAuthenticated) return;

    return subscribeToNotificationsStream(
      (newNotif) => {
        setUnreadCount((c) => c + 1);
        setNotifications((prev) => [newNotif, ...prev.filter((n) => n.id !== newNotif.id)]);
        playNotificationTone();
      },
      {
        // O que chegou enquanto a ligação esteve em baixo não vem pelo stream
        onReconnect: () => void refreshUnread(),
        // Refresh recusado: a sessão acabou mesmo, como no apiClient
        onSessionExpired: () => {
          window.location.href = "/?error=session_expired";
        },
      },
    );
  }, [isAuthenticated, refreshUnread]);

  // Recarrega sempre que abrir ou mudar o filtro
  useEffect(() => {
    if (isOpen) {
      void loadNotifications(activeTab === "unread");
    }
  }, [isOpen, activeTab, loadNotifications]);

  // Fecha ao clicar fora ou com Escape
  useEffect(() => {
    if (!isOpen) return;

    const handleOutsideClick = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const handleNotificationClick = async (notif: AppNotification) => {
    if (!notif.readAt) {
      // Optimistic update
      setNotifications((prev) =>
        prev.map((n) => (n.id === notif.id ? { ...n, readAt: new Date().toISOString() } : n)),
      );
      setUnreadCount((c) => Math.max(0, c - 1));
      // Se falhar, volta a ler o contador real em vez de deixar o sino dessincronizado
      markNotificationRead(notif.id).catch((err) => {
        console.warn("Failed to mark notification read:", err);
        void refreshUnread();
      });
    }

    setIsOpen(false);

    if (notif.url) {
      router.push(notif.url);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await markAllNotificationsRead();
      setNotifications((prev) =>
        prev.map((n) => ({ ...n, readAt: n.readAt || new Date().toISOString() })),
      );
      setUnreadCount(0);
    } catch (err) {
      console.error("Failed to mark all as read:", err);
    }
  };

  const safeNotifications = Array.isArray(notifications) ? notifications : [];
  const displayedNotifications =
    activeTab === "unread" ? safeNotifications.filter((n) => !n.readAt) : safeNotifications;

  return (
    <div className="relative" ref={popoverRef}>
      <Tooltip content="Centro de Notificações">
        <div className="relative">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsOpen((prev) => !prev)}
            className={`!p-2 transition-colors ${
              isOpen
                ? "bg-surface-muted text-[#14E8C4]"
                : "text-text-secondary hover:text-[#14E8C4]"
            }`}
            aria-label="Notificações"
            aria-expanded={isOpen}
          >
            <Icon name="Bell" size="md" />
          </Button>

          {/* Badge counter or indicator dot */}
          {unreadCount > 0 && (
            <span
              className="absolute -top-1 -right-1 flex h-4 min-w-4 animate-pulse items-center justify-center rounded-full bg-[#14E8C4] px-1 text-[10px] font-black text-black shadow-sm"
              title={`${unreadCount} novas notificações`}
            >
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </div>
      </Tooltip>

      {/* Dropdown Popover */}
      {isOpen && (
        <div className="animate-slide-down border-border bg-surface fixed inset-x-3 top-[80px] z-[var(--z-dropdown)] overflow-hidden rounded-xl border shadow-2xl sm:absolute sm:inset-x-auto sm:top-[calc(100%+12px)] sm:right-0 sm:w-96">
          {/* Header */}
          <div className="border-border bg-surface-muted/60 flex items-center justify-between border-b px-4 py-3">
            <div className="flex items-center gap-2">
              <h3 className="text-text-primary text-xs font-black tracking-wider uppercase">
                <span className="mr-1 text-[#14E8C4]">_</span>Notificações
              </h3>
              {unreadCount > 0 && (
                <span className="rounded-full bg-[#14E8C4]/15 px-2 py-0.5 text-[10px] font-bold text-[#14E8C4]">
                  {unreadCount} {unreadCount === 1 ? "nova" : "novas"}
                </span>
              )}
            </div>

            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="text-text-secondary text-[11px] font-medium transition-colors hover:text-[#14E8C4]"
              >
                Marcar todas como lidas
              </button>
            )}
          </div>

          {/* Filter Tabs */}
          <div className="border-border bg-surface flex border-b text-[11px] font-bold tracking-wider uppercase">
            <button
              type="button"
              onClick={() => setActiveTab("all")}
              className={`flex-1 border-b-2 py-2 text-center transition-colors ${
                activeTab === "all"
                  ? "border-[#14E8C4] bg-[#14E8C4]/5 text-[#14E8C4]"
                  : "text-text-secondary hover:text-text-primary border-transparent"
              }`}
            >
              Todas
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("unread")}
              className={`flex-1 border-b-2 py-2 text-center transition-colors ${
                activeTab === "unread"
                  ? "border-[#14E8C4] bg-[#14E8C4]/5 text-[#14E8C4]"
                  : "text-text-secondary hover:text-text-primary border-transparent"
              }`}
            >
              Por ler {unreadCount > 0 && `(${unreadCount})`}
            </button>
          </div>

          {/* List */}
          <div className="divide-border/60 max-h-[380px] divide-y overflow-y-auto">
            {isLoading ? (
              <div className="text-text-secondary flex items-center justify-center p-8">
                <Icon name="Loader2" size="md" className="animate-spin text-[#14E8C4]" />
              </div>
            ) : displayedNotifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-4 py-10 text-center">
                <div className="bg-surface-muted text-text-secondary mb-2 rounded-full p-3">
                  <Icon name="Inbox" size="md" />
                </div>
                <p className="text-text-primary text-xs font-bold">
                  {activeTab === "unread" ? "Tudo em dia!" : "Sem notificações"}
                </p>
                <p className="text-text-secondary mt-1 text-[11px]">
                  {activeTab === "unread"
                    ? "Não tens notificações por ler neste momento."
                    : "Quando houver novos alertas de postos, tickets ou eventos, eles aparecerão aqui."}
                </p>
              </div>
            ) : (
              displayedNotifications.map((n) => {
                const isUnread = !n.readAt;
                const iconName = getNotificationIcon(n.type);

                return (
                  <div
                    key={n.id}
                    onClick={() => handleNotificationClick(n)}
                    className={`flex cursor-pointer items-start gap-3 p-3.5 text-left transition-colors ${
                      isUnread
                        ? "bg-[#14E8C4]/5 hover:bg-[#14E8C4]/10"
                        : "hover:bg-surface-muted/50"
                    }`}
                  >
                    {/* Icon container */}
                    <div
                      className={`mt-0.5 shrink-0 rounded-lg p-2 ${
                        isUnread
                          ? "bg-[#14E8C4]/20 text-[#14E8C4]"
                          : "bg-surface-muted text-text-secondary"
                      }`}
                    >
                      <Icon name={iconName} size="xs" />
                    </div>

                    {/* Content */}
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-start justify-between gap-1">
                        <p
                          className={`line-clamp-2 text-xs leading-snug ${
                            isUnread
                              ? "text-text-primary font-bold"
                              : "text-text-secondary font-medium"
                          }`}
                        >
                          {n.title}
                        </p>
                        {isUnread && (
                          <span
                            className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#14E8C4]"
                            aria-label="Não lida"
                          />
                        )}
                      </div>
                      <p className="text-text-secondary line-clamp-2 text-[11px] leading-relaxed">
                        {n.body}
                      </p>
                      <p className="text-text-secondary/80 font-mono text-[10px]">
                        {formatTimeAgo(n.createdAt)}
                      </p>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Footer */}
          <div className="border-border bg-surface-muted/40 border-t p-2.5 text-center">
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                router.push("/backoffice/conta/notificacoes");
              }}
              className="text-text-secondary inline-flex items-center gap-1.5 text-[11px] font-bold transition-colors hover:text-[#14E8C4]"
            >
              <Icon name="SlidersHorizontal" size="xs" />
              <span>Preferências de Notificações</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
