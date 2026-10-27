"use client";

import { useEffect } from "react";
import { markNotificationRead } from "@/lib/notifications/client";

/**
 * Ao abrir a app através de um push do sistema, o URL traz `?notification=<id>`.
 * Marca a notificação como lida e limpa o parâmetro da barra de endereço.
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
        window.dispatchEvent(
          new CustomEvent("checkcadete:notification-read", { detail: { id: notificationId } })
        );
      });

    params.delete("notification");
    const query = params.toString();
    const newUrl = `${window.location.pathname}${query ? `?${query}` : ""}`;
    window.history.replaceState(null, "", newUrl);
  }, []);

  return null;
}
