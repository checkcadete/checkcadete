"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/common/Icon";
import {
  fetchNotifications,
  fetchUnreadCount,
  markAllNotificationsRead,
  markNotificationRead,
  subscribeToNotificationsStream,
} from "@/lib/notifications/client";
import type { AppNotification } from "@/lib/notifications/types";

function formatTimeAgo(isoString: string): string {
  try {
    const diffMs = Date.now() - new Date(isoString).getTime();
    const diffSec = Math.floor(diffMs / 1000);
    const diffMin = Math.floor(diffSec / 60);
    const diffHours = Math.floor(diffMin / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffSec < 60) return "Agora mesmo";
    if (diffMin < 60) return `há ${diffMin} min`;
    if (diffHours < 24) return `há ${diffHours} ${diffHours === 1 ? "hora" : "horas"}`;
    if (diffDays === 1) return "Ontem";
    if (diffDays < 7) return `há ${diffDays} dias`;
    return new Date(isoString).toLocaleDateString("pt-PT", {
      day: "2-digit",
      month: "2-digit",
    });
  } catch {
    return "";
  }
}

function getNotificationIcon(type: string): string {
  if (type.startsWith("WS_")) return "Monitor";
  if (type.startsWith("PS_")) return "Gamepad2";
  if (type.startsWith("PACE_")) return "TrendingUp";
  if (type.startsWith("ACCOUNT_")) return "Shield";
  if (type.startsWith("MEAL_")) return "Utensils";
  return "Bell";
}

function playNotificationChime(): void {
  try {
    if (typeof window === "undefined") return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(587.33, ctx.currentTime);
    osc.frequency.setValueAtTime(880, ctx.currentTime + 0.08);

    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.22);
  } catch {
    // Ignore audio errors
  }
}

export function NotificationBell() {
  const router = useRouter();
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<"all" | "unread">("all");
  const popoverRef = useRef<HTMLDivElement>(null);

  const refreshUnread = useCallback(async () => {
    try {
      const count = await fetchUnreadCount();
      setUnreadCount(count);
    } catch {
      // Ignore
    }
  }, []);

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
      console.warn("Failed to load notifications in app:", err);
      setNotifications([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshUnread();

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        void refreshUnread();
      }
    };

    const handleExternalRead = (e: Event) => {
      const customEvent = e as CustomEvent<{ id: string }>;
      const id = customEvent.detail?.id;
      if (id) {
        setNotifications((prev) =>
          prev.map((n) => (n.id === id ? { ...n, readAt: new Date().toISOString() } : n))
        );
      }
      void refreshUnread();
    };

    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("checkcadete:notification-read", handleExternalRead);

    const cleanupStream = subscribeToNotificationsStream((newNotif) => {
      setUnreadCount((c) => c + 1);
      setNotifications((prev) => [newNotif, ...prev.filter((n) => n.id !== newNotif.id)]);
      playNotificationChime();
    });

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("checkcadete:notification-read", handleExternalRead);
      cleanupStream();
    };
  }, [refreshUnread]);

  useEffect(() => {
    if (isOpen) {
      void loadNotifications(activeTab === "unread");
    }
  }, [isOpen, activeTab, loadNotifications]);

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
      setNotifications((prev) =>
        prev.map((n) => (n.id === notif.id ? { ...n, readAt: new Date().toISOString() } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
      void markNotificationRead(notif.id);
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
        prev.map((n) => ({ ...n, readAt: n.readAt || new Date().toISOString() }))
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
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className={`relative p-2 transition-colors rounded-sm ${
          isOpen
            ? "text-purple bg-lavender/10"
            : "text-gray hover:text-purple"
        }`}
        aria-label="Notificações"
        aria-expanded={isOpen}
      >
        <Icon name="Bell" size="md" />

        {unreadCount > 0 && (
          <span
            className="absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-turquoise px-1 text-[10px] font-black text-purple-deep shadow-sm animate-pulse"
            title={`${unreadCount} novas notificações`}
          >
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="fixed inset-x-3 top-[68px] z-50 sm:absolute sm:inset-x-auto sm:right-0 sm:top-[calc(100%+8px)] sm:w-96 overflow-hidden rounded-sm border border-lavender/30 bg-surface shadow-2xl animate-in fade-in zoom-in-95 duration-150">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-lavender/20 bg-lavender/5 px-4 py-3">
            <div className="flex items-center gap-2">
              <h3 className="text-xs font-black uppercase tracking-wider text-ink">
                <span className="text-turquoise mr-1">_</span>Notificações
              </h3>
              {unreadCount > 0 && (
                <span className="rounded-full bg-purple/15 px-2 py-0.5 text-[10px] font-bold text-purple">
                  {unreadCount} {unreadCount === 1 ? "nova" : "novas"}
                </span>
              )}
            </div>

            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="text-[11px] font-medium text-gray hover:text-purple transition-colors"
              >
                Marcar como lidas
              </button>
            )}
          </div>

          {/* Filter Tabs */}
          <div className="flex border-b border-lavender/20 bg-surface text-[11px] font-bold uppercase tracking-wider">
            <button
              type="button"
              onClick={() => setActiveTab("all")}
              className={`flex-1 py-2 text-center transition-colors border-b-2 ${
                activeTab === "all"
                  ? "border-purple text-purple bg-purple/5"
                  : "border-transparent text-gray hover:text-ink"
              }`}
            >
              Todas
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("unread")}
              className={`flex-1 py-2 text-center transition-colors border-b-2 ${
                activeTab === "unread"
                  ? "border-purple text-purple bg-purple/5"
                  : "border-transparent text-gray hover:text-ink"
              }`}
            >
              Por ler {unreadCount > 0 && `(${unreadCount})`}
            </button>
          </div>

          {/* List */}
          <div className="max-h-[380px] divide-y divide-lavender/15 overflow-y-auto">
            {isLoading ? (
              <div className="flex items-center justify-center p-8 text-gray">
                <Icon name="Loader2" size="md" className="animate-spin text-purple" />
              </div>
            ) : displayedNotifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 px-4 text-center">
                <div className="mb-2 rounded-full bg-lavender/10 p-3 text-gray">
                  <Icon name="Inbox" size="md" />
                </div>
                <p className="text-xs font-bold text-ink">
                  {activeTab === "unread" ? "Tudo lido!" : "Sem notificações"}
                </p>
                <p className="text-[11px] text-gray mt-1">
                  {activeTab === "unread"
                    ? "Não tens notificações por ler no momento."
                    : "Os alertas sobre os teus reportes de postos e reservas da PlayStation aparecerão aqui."}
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
                    className={`flex items-start gap-3 p-3.5 transition-colors cursor-pointer text-left ${
                      isUnread
                        ? "bg-lavender/10 hover:bg-lavender/20"
                        : "hover:bg-lavender/5"
                    }`}
                  >
                    <div
                      className={`mt-0.5 shrink-0 rounded-sm p-2 ${
                        isUnread
                          ? "bg-purple/20 text-purple"
                          : "bg-lavender/10 text-gray"
                      }`}
                    >
                      <Icon name={iconName} size="xs" />
                    </div>

                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-start justify-between gap-1">
                        <p
                          className={`text-xs leading-snug line-clamp-2 ${
                            isUnread ? "font-bold text-ink" : "font-medium text-gray"
                          }`}
                        >
                          {n.title}
                        </p>
                        {isUnread && (
                          <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-purple" />
                        )}
                      </div>
                      <p className="text-[11px] leading-relaxed text-gray line-clamp-2">
                        {n.body}
                      </p>
                      <p className="text-[10px] text-gray/80 font-mono">
                        {formatTimeAgo(n.createdAt)}
                      </p>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Footer */}
          <div className="border-t border-lavender/20 bg-lavender/5 p-2.5 text-center">
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                router.push("/cadet/definicoes/notificacoes");
              }}
              className="inline-flex items-center gap-1.5 text-[11px] font-bold text-gray hover:text-purple transition-colors"
            >
              <Icon name="SlidersHorizontal" size="xs" />
              <span>Definições de Notificações</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
