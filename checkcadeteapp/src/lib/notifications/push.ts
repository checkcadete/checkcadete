import type { PushState } from "./types";

const APP_ID = "APP";
const API_PREFIX = "/api/v1";

export const isPushSupported = () =>
  typeof window !== "undefined" &&
  "serviceWorker" in navigator &&
  "PushManager" in window &&
  "Notification" in window;

export const isIos = () =>
  typeof navigator !== "undefined" && /iphone|ipad|ipod/i.test(navigator.userAgent);

export const isStandalone = () =>
  typeof window !== "undefined" &&
  (window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as unknown as { standalone?: boolean }).standalone === true);

/**
 * No iPhone no Safari fora do ecrã principal, o Web Push não está disponível.
 * Deve-se mostrar instruções de instalação no ecrã principal.
 */
export const needsInstallForPush = () => isIos() && !isStandalone();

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
    const res = await fetch(`${API_PREFIX}/notifications/push/public-key`, {
      credentials: "include",
    });
    if (!res.ok) return null;
    const body = await res.json();
    return body.data?.enabled ? body.data.publicKey : null;
  } catch {
    return null;
  }
}

async function sendSubscription(subscription: PushSubscription) {
  const json = subscription.toJSON();
  await fetch(`${API_PREFIX}/notifications/push/subscriptions`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      app: APP_ID,
      endpoint: json.endpoint,
      keys: { p256dh: json.keys?.p256dh, auth: json.keys?.auth },
      userAgent: typeof navigator !== "undefined" ? navigator.userAgent : undefined,
    }),
  });
}

export async function getPushState(): Promise<PushState> {
  if (!isPushSupported() || needsInstallForPush()) return "unsupported";
  const pubKey = await getPublicKey();
  if (!pubKey) return "server-off";
  if (Notification.permission === "denied") return "denied";
  const registration = await navigator.serviceWorker.getRegistration();
  const subscription = await registration?.pushManager.getSubscription();
  return Notification.permission === "granted" && subscription ? "enabled" : "default";
}

/**
 * Chamar apenas a partir de um clique explícito do utilizador (obrigatório no Safari/iPhone).
 */
export async function enablePush(): Promise<PushState> {
  if (!isPushSupported()) return "unsupported";
  if (needsInstallForPush()) return "unsupported";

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
    console.warn("Failed to sync push subscription in app:", err);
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

    await fetch(`${API_PREFIX}/notifications/push/subscriptions/remove`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ endpoint: subscription.endpoint }),
    }).catch(() => {});
    await subscription.unsubscribe();
  } catch (err) {
    console.warn("Failed to disable push in app:", err);
  }
}
