"use client";

import { useEffect } from "react";
import { markNotificationRead } from "@/lib/notifications/client";

/**
 * Quando o utilizador clica numa notificação push, o service worker abre a URL
 * com o parâmetro `?notification=<id>`.
 * Este componente detecta o parâmetro, marca a notificação como lida na API
 * e limpa o parâmetro da barra de endereço de forma limpa.
 */
export function NotificationUrlListener() {
  useEffect(() => {
    if (typeof window === "undefined") return;

    const params = new URLSearchParams(window.location.search);
    const notificationId = params.get("notification");
    if (!notificationId) return;

    markNotificationRead(notificationId)
      .catch((err) => console.warn("Failed to mark notification read from URL:", err))
      .finally(() => {
        // Disparar evento para atualizar o sino se estiver montado
        window.dispatchEvent(
          new CustomEvent("checkcadete:notification-read", { detail: { id: notificationId } }),
        );
      });

    // Remover o parâmetro da URL sem recarregar a página
    params.delete("notification");
    const query = params.toString();
    const newUrl = `${window.location.pathname}${query ? `?${query}` : ""}`;
    window.history.replaceState(null, "", newUrl);
  }, []);

  return null;
}
