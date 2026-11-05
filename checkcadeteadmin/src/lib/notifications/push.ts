import { apiClient } from "@/lib/http/client";
import type { PushState } from "./types";

const APP_ID = "ADMIN";

export const isPushSupported = () =>
  typeof window !== "undefined" &&
  "serviceWorker" in navigator &&
  "PushManager" in window &&
  "Notification" in window;

function urlBase64ToUint8Array(base64: string): Uint8Array {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  const buffer = new ArrayBuffer(raw.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < raw.length; ++i) {
    outputArray[i] = raw.charCodeAt(i);
  }
  return outputArray;
}

export async function getPublicKey(): Promise<string | null> {
  try {
    const body = await apiClient<{
      success: boolean;
      data: { enabled: boolean; publicKey: string | null };
    }>("/notifications/push/public-key");
    return body.data?.enabled && body.data.publicKey ? body.data.publicKey : null;
  } catch {
    return null;
  }
}

// Usa o apiClient para renovar a sessão em 401 e lançar ApiError com a mensagem da API
// (ex.: 403 "Só o staff pode receber notificações do painel."), em vez de dar o push
// como activo quando o registo falhou.
async function sendSubscription(subscription: PushSubscription): Promise<void> {
  const json = subscription.toJSON();
  await apiClient<{ success: boolean; message?: string }>("/notifications/push/subscriptions", {
    method: "POST",
    body: {
      app: APP_ID,
      endpoint: json.endpoint,
      keys: { p256dh: json.keys?.p256dh, auth: json.keys?.auth },
      userAgent: typeof navigator !== "undefined" ? navigator.userAgent.slice(0, 300) : undefined,
    },
  });
}

export async function getPushState(): Promise<PushState> {
  if (!isPushSupported()) return "unsupported";
  const pubKey = await getPublicKey();
  if (!pubKey) return "server-off";
  if (Notification.permission === "denied") return "denied";
  const registration = await navigator.serviceWorker.getRegistration();
  const subscription = await registration?.pushManager.getSubscription();
  return Notification.permission === "granted" && subscription ? "enabled" : "default";
}

/**
 * Chamar apenas a partir de um clique explícito do utilizador (obrigatório em browsers modernos).
 */
export async function enablePush(): Promise<PushState> {
  if (!isPushSupported()) return "unsupported";
  const publicKey = await getPublicKey();
  if (!publicKey) return "server-off";

  const permission = await Notification.requestPermission();
  if (permission !== "granted") return permission === "denied" ? "denied" : "default";

  const registration = await navigator.serviceWorker.register("/sw.js");
  await navigator.serviceWorker.ready;

  const subscription =
    (await registration.pushManager.getSubscription()) ??
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey) as unknown as BufferSource,
    }));

  await sendSubscription(subscription);
  return "enabled";
}

/**
 * Chamar ao arrancar a app com sessão iniciada e após o login.
 * Mantém a API sincronizada se o browser renovar a subscrição ou trocar de conta.
 */
export async function syncPush(): Promise<void> {
  if (!isPushSupported() || Notification.permission !== "granted") return;
  try {
    const registration = await navigator.serviceWorker.register("/sw.js");
    const subscription = await registration.pushManager.getSubscription();
    if (subscription) {
      await sendSubscription(subscription);
    } else {
      await enablePush();
    }
  } catch (err) {
    console.warn("Failed to sync push subscription:", err);
  }
}

/**
 * Desactiva o push neste dispositivo.
 * DEVE ser chamado ANTES de terminar a sessão (ainda com o cookie de autenticação válido).
 */
export async function disablePush(): Promise<void> {
  if (!isPushSupported()) return;
  try {
    const registration = await navigator.serviceWorker.getRegistration();
    const subscription = await registration?.pushManager.getSubscription();
    if (!subscription) return;

    // apiClient renova o access token se tiver expirado; sem isso o dispositivo
    // ficava registado na API e continuava a receber push depois do logout.
    await apiClient<{ success: boolean }>("/notifications/push/subscriptions/remove", {
      method: "POST",
      body: { endpoint: subscription.endpoint },
    }).catch(() => {});
    await subscription.unsubscribe();
  } catch (err) {
    console.warn("Failed to disable push:", err);
  }
}
