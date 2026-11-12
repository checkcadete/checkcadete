# Guia de Integração Frontend — Notificações (Centro de notificações e Web Push)

**CheckCadete · 42 Luanda**
Destinatários: equipas de frontend do **checkcadeteapp** (cadetes) e do **checkcadeteadmin** (staff)

Este guia explica **como funcionam as notificações**, **como explicá-las aos utilizadores** e **como as implementar** nos dois projectos Next.js. A mecânica é a mesma nos dois; as diferenças estão assinaladas com **[APP]** e **[ADMIN]**.

Para já, as notificações vêm do módulo SGA (Postos e Helpdesk). Outros módulos vão acrescentar tipos novos **sem mudanças no frontend**: o service worker e o sino tratam qualquer tipo.

---

## Índice

1. [O que é e como se relaciona com o tempo real do SGA](#1-o-que-é-e-como-se-relaciona-com-o-tempo-real-do-sga)
2. [Como explicar aos utilizadores](#2-como-explicar-aos-utilizadores)
3. [Conceitos](#3-conceitos)
4. [Autenticação e convenções](#4-autenticação-e-convenções)
5. [Modelos de dados](#5-modelos-de-dados)
6. [Tipos de notificação](#6-tipos-de-notificação)
7. [Endpoints](#7-endpoints)
8. [Service worker (`public/sw.js`)](#8-service-worker-publicswjs)
9. [Activar, sincronizar e desactivar o push](#9-activar-sincronizar-e-desactivar-o-push)
10. [Quando pedir a permissão](#10-quando-pedir-a-permissão)
11. [PWA e iPhone [APP]](#11-pwa-e-iphone-app)
12. [O sino 🔔 (centro de notificações)](#12-o-sino--centro-de-notificações)
13. [Ecrã de preferências](#13-ecrã-de-preferências)
14. [Configuração do Next.js](#14-configuração-do-nextjs)
15. [Tratamento de erros](#15-tratamento-de-erros)
16. [Como testar](#16-como-testar)
17. [Checklist de entrega](#17-checklist-de-entrega)

---

## 1. O que é e como se relaciona com o tempo real do SGA

Há **três** mecanismos, cada um com o seu papel:

| Mecanismo | Para quê | Quando funciona |
|---|---|---|
| **Stream do SGA** (`/workstations/stream`) | Manter **ecrãs abertos** actualizados (mapa, fila, detalhe) | Só com a página aberta |
| **Centro de notificações** (sino 🔔) | Lista das notificações da pessoa, com lidas/não lidas | Sempre: tudo fica guardado |
| **Web Push** | Avisar quem **não está a olhar** para a app (aviso do sistema no telemóvel/computador) | Com a permissão dada, mesmo com a app fechada |

Cada notificação vai **sempre** para o sino. O push é um **extra**: só chega a quem activou as notificações naquele dispositivo e respeita as preferências da pessoa.

Implementação técnica: **Web Push nativo** (padrão W3C, com chaves VAPID). **Não** se usa Firebase, OneSignal nem qualquer SDK externo.

---

## 2. Como explicar aos utilizadores

**[APP] Pedido de permissão (depois do primeiro reporte)**
> Queres ser avisado quando o problema estiver resolvido? Activa as notificações e recebes o aviso no telemóvel, mesmo com a app fechada.

**[ADMIN] Cartão no primeiro acesso ao painel**
> Activa as notificações para saberes logo quando uma máquina deixa de funcionar, quando te atribuem um ticket ou quando um ticket passa o prazo. Podes escolher que avisos recebes e definir um horário de silêncio.

**[APP] iPhone**
> No iPhone, as notificações só funcionam com a CheckCadete no ecrã principal: toca em **Partilhar** ⬆️ e depois em **Adicionar ao ecrã principal**. Abre a app a partir do novo ícone e activa as notificações.

**Preferências**
> Escolhe que avisos queres receber no telemóvel. Os avisos desligados continuam a aparecer no sino 🔔 da app.

---

## 3. Conceitos

- **`app`**: cada notificação e cada dispositivo pertencem a um frontend: **`APP`** (checkcadeteapp) ou **`ADMIN`** (checkcadeteadmin). Cada projecto usa **sempre o seu valor** em todos os pedidos. Um membro do staff que use os dois tem notificações separadas em cada um.
- **Dispositivo (subscrição)**: um browser num aparelho onde a pessoa activou o push. A mesma pessoa pode ter vários (telemóvel, computador de casa, computador da escola).
- **`url`**: caminho **relativo** dentro do frontend da notificação (ex.: `/cadet/helpdesk?ticket=cm…`). Ao tocar na notificação, o service worker abre esse caminho. Os caminhos estão todos em `src/modules/notifications/frontend-routes.ts`; os parâmetros `?tab=` e `?ticket=` são lidos pela página de destino.
- **`tag`**: agrupa notificações no dispositivo. Uma notificação nova com a mesma `tag` **substitui** a anterior (ex.: vários avisos do mesmo ticket ficam só um).
- **Preferências**: tipos silenciados e horário de silêncio afectam **só o push**; o sino recebe tudo.

---

## 4. Autenticação e convenções

- **Base URL:** `{API}/api/v1/notifications`
- **Autenticação:** a mesma do resto: cookie `access_token`, `credentials: 'include'` / `withCredentials: true`.
- **Permissões:** qualquer utilizador autenticado. `app=ADMIN` nos dispositivos só é aceite para STAFF/ADMIN (`403` para cadetes).
- **Respostas:** `{ success: true, data, ... }`. Mensagens de erro em português, prontas a mostrar.
- **Datas** em UTC; mostrar em hora de Luanda (ver os guias do SGA).
- **Documentação interactiva:** `{API}/api/v1/docs`, secção **Notificações**.

---

## 5. Modelos de dados

### 5.1 Notificação (`AppNotification`)

```ts
type NotificationApp = 'APP' | 'ADMIN';

interface AppNotification {
  id: string;
  userId: string;
  app: NotificationApp;
  type: string;                 // Ver secção 6. Tratar tipos desconhecidos de forma genérica
  title: string;                // Pronto a mostrar (pode ter emoji: 🔴 ✅ 💬 📌 ↩️ ⏰ ⚠️)
  body: string;
  url: string | null;           // Caminho relativo neste frontend
  data: Record<string, unknown> | null; // Ex.: { ticketId }
  readAt: string | null;        // null = por ler
  createdAt: string;
}
```

### 5.2 Conteúdo do push (o que o service worker recebe)

```ts
interface PushPayload {
  notificationId: string | null; // null = push de teste (não está no sino)
  type: string;                  // 'TEST' no push de teste
  title: string;
  body: string;
  url: string | null;
  tag: string | null;
}
```

### 5.3 Preferências (`NotificationSettings`)

```ts
interface NotificationSettings {
  mutedTypes: string[];           // Tipos sem push
  quietHoursStart: string | null; // "22:00" (hora de Luanda)
  quietHoursEnd: string | null;   // "07:00"
  types: {                        // Tipos que ESTE utilizador pode receber (para o ecrã de preferências)
    type: string;
    app: NotificationApp;
    label: string;                // Já em português
    description: string;
  }[];
}
```

---

## 6. Tipos de notificação

O frontend **não precisa** de traduzir nada: `title` e `body` já vêm prontos e as preferências trazem `label` e `description`. A tabela serve para conhecer os casos e as rotas que têm de existir.

| `type` | Frontend | Quem recebe | Exemplo de título | `url` (rota que tem de existir) |
|---|---|---|---|---|
| `WS_TICKET_RESOLVED` | APP | Quem reportou e quem fez "+1" | ✅ O teu reporte #57 foi resolvido | `/cadet/helpdesk?ticket=[ticketId]` |
| `WS_TICKET_REJECTED` | APP | Quem reportou | Reporte #57 não aceite | `/cadet/helpdesk?ticket=[ticketId]` |
| `WS_TICKET_COMMENT` | APP | Quem reportou e quem fez "+1" | 💬 Novo comentário no reporte #57 | `/cadet/helpdesk?ticket=[ticketId]` |
| `WS_TICKET_BLOCKING_CREATED` | ADMIN | Todo o staff | 🔴 Posto c2r5s7 inutilizável | `/backoffice/postos?tab=helpdesk&ticket=[ticketId]` |
| `WS_TICKET_ASSIGNED` | ADMIN | O staff a quem um colega atribuiu o ticket | 📌 Ticket #57 atribuído a ti | `/backoffice/postos?tab=helpdesk&ticket=[ticketId]` |
| `WS_TICKET_REOPENED` | ADMIN | O responsável (ou todo o staff) | ↩️ Ticket #57 reaberto | `/backoffice/postos?tab=helpdesk&ticket=[ticketId]` |
| `WS_TICKET_SLA` | ADMIN | Todo o staff ou o responsável | ⏰ Ticket #57 sem resposta há mais de 4 h · ⏰ 5 tickets passaram o prazo | `/backoffice/postos?tab=helpdesk&ticket=[ticketId]` ou `/backoffice/postos?tab=helpdesk` |
| `WS_SUSPECT_DETECTED` | ADMIN | Todo o staff | ⚠️ 2 posto(s) suspeito(s) | `/backoffice/postos?tab=inventario&suspect=true` |

**PlayStation, conta e pace**

| `type` | Frontend | Quem recebe | Exemplos de título | `url` |
|---|---|---|---|---|
| `PS_RESERVATION_REMINDER` | APP | Dono e participantes da reserva | 🎮 A tua reserva começa às 14:30 · ⏳ Ainda não levantaste a consola · ⏰ A sessão termina às 15:30 · ⚠️ Devolução da consola em atraso | `/cadet/playstation?tab=reservations` |
| `PS_RESERVATION_UPDATE` | APP | Dono e participantes (excepto quem fez a acção) | 🎮 Foste incluído numa reserva · Reserva da PlayStation cancelada · Reserva marcada como falta · ⏱️ Sessão prolongada até às 16:00 | `/cadet/playstation?tab=reservations` |
| `PS_INCIDENT` | APP | O responsável pelo dano | Incidente na PlayStation: Dano · Incidente na PlayStation actualizado: Dano | `/cadet/playstation?tab=reservations` |
| `PS_DISCIPLINE` | APP | O cadete em causa | Medida disciplinar: Admoestação · Medida disciplinar revogada/terminada · Acesso à PlayStation concedido/restringido · A tua denúncia foi analisada | `/cadet/playstation?tab=rules` (medidas e denúncias) ou `/cadet/playstation?tab=eligibility` |
| `PS_REPORT_CREATED` | ADMIN | Todo o staff | 🚩 Nova denúncia na PlayStation | `/backoffice/playstation/denuncias` |
| `ACCOUNT_BLOCK` | APP | O cadete | 🔒 A tua conta CheckCadete foi bloqueada · 🔓 A tua conta foi desbloqueada · 🔓 O bloqueio da tua conta terminou | `/cadet` |
| `PACE_STATUS` | APP | O estudante | ⚠️ O teu pace está acima do limite · ⛔ Benefícios suspensos · ✅ Benefícios repostos · Isenção de pace concedida/removida | `/cadet` (a app mostra o banner do pace) |
| `PACE_SAFETY_LIMIT` | ADMIN | Todo o staff | 🛑 Suspensões de pace em espera | `/backoffice/pace/regras/[ruleId]` |

**Assuntos sensíveis** (`PS_DISCIPLINE`, `PS_INCIDENT` e `PACE_STATUS`, excepto "benefícios repostos"): o **aviso no dispositivo é genérico** (ex.: *"Há uma actualização sobre o teu acesso à PlayStation. Abre a app para ver."*), para não aparecer no ecrã bloqueado. O texto completo está no sino. O frontend não tem de fazer nada: o service worker mostra o que recebe.

**Conta bloqueada:** um cadete bloqueado **não consegue entrar** na app (a API recusa a sessão), por isso não lê o sino. O aviso no dispositivo traz o texto completo (motivo e duração). Ao tocar, a app deve mostrar o ecrã de conta bloqueada que já existe (`GET /users/me/block-status`) em vez de um erro.

O **ícone** de cada notificação no sino pode vir do prefixo do tipo (`WS_` = Postos, `PS_` = PlayStation, `PACE_` = Pace, `ACCOUNT_` = Conta) ou do emoji do título.

---

## 7. Endpoints

| Método e caminho | Corpo / query | Resposta / notas |
|---|---|---|
| `GET /notifications` | `app`, `unread?` (`true`), `page`, `perPage` (default 20) | Lista paginada + **`unreadCount`** |
| `GET /notifications/unread-count` | `app` | `{ unreadCount }` |
| `GET /notifications/stream` | `app` | **SSE**: evento `notification` (a `AppNotification` nova) e `heartbeat` |
| `POST /notifications/:id/read` | — | `404` se não for do utilizador |
| `POST /notifications/read-all` | `{ app }` | `{ marked }` |
| `GET /notifications/settings` | — | `NotificationSettings` |
| `PUT /notifications/settings` | `{ mutedTypes?, quietHoursStart?, quietHoursEnd? }` | `mutedTypes` substitui a lista. Silêncio: os dois ou nenhum (`null`) |
| `GET /notifications/push/public-key` | — | `{ enabled, publicKey }`. `enabled: false` = servidor sem push: esconder o botão de activar |
| `POST /notifications/push/subscriptions` | `{ app, endpoint, keys: { p256dh, auth }, userAgent? }` | Regista/actualiza este dispositivo. Pode repetir-se |
| `POST /notifications/push/subscriptions/remove` | `{ endpoint }` | Remove este dispositivo (desactivar ou terminar a sessão) |
| `POST /notifications/push/test` | `{ app }` | Envia um push de teste para os dispositivos da pessoa. `400` sem dispositivos; `503` se o servidor não tiver push |

---

## 8. Service worker (`public/sw.js`)

O service worker recebe o push (mesmo com a app fechada), mostra o aviso e abre o link ao tocar. Ficheiro **igual nos dois projectos**, em `public/sw.js` (servido em `/sw.js`, com âmbito em todo o site):

```js
/* public/sw.js — CheckCadete (notificações) */

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { title: 'CheckCadete', body: event.data ? event.data.text() : '' };
  }

  const title = payload.title || 'CheckCadete';
  const options = {
    body: payload.body || '',
    icon: '/icons/icon-192.png',
    badge: '/icons/badge-72.png',          // Monocromático (barra de estado no Android)
    tag: payload.tag || undefined,
    renotify: Boolean(payload.tag),        // Mesmo com a mesma tag, voltar a avisar
    data: { url: payload.url || '/', notificationId: payload.notificationId || null },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const { url, notificationId } = event.notification.data || {};
  const target = new URL(url || '/', self.location.origin);
  if (notificationId) target.searchParams.set('notification', notificationId); // A página marca como lida

  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const existing = windows.find((client) => new URL(client.url).origin === self.location.origin);

    if (existing) {
      await existing.focus();
      return existing.navigate(target.href);
    }
    return self.clients.openWindow(target.href);
  })());
});
```

> **Porquê `?notification=…`:** o service worker não deve chamar a API (cookies entre domínios são pouco fiáveis neste contexto). A página aberta lê o parâmetro, chama `POST /notifications/:id/read` e retira-o do URL (secção 12.4).

Ícones necessários em `public/icons/`: `icon-192.png`, `icon-512.png` (cor) e `badge-72.png` (branco sobre transparente).

---

## 9. Activar, sincronizar e desactivar o push

Um módulo partilhado, por exemplo `lib/push.ts`. **[APP]** usa `APP_ID = 'APP'`; **[ADMIN]** usa `APP_ID = 'ADMIN'`.

```ts
// lib/push.ts
const API = process.env.NEXT_PUBLIC_API_URL;
const APP_ID: 'APP' | 'ADMIN' = 'APP'; // 'ADMIN' no checkcadeteadmin

export type PushState =
  | 'unsupported'   // Browser sem suporte (ou iPhone fora do ecrã principal)
  | 'server-off'    // A API não tem Web Push configurado
  | 'denied'        // O utilizador bloqueou nas definições do browser
  | 'default'       // Ainda não foi perguntado
  | 'enabled';      // Activo neste dispositivo

export const isPushSupported = () =>
  typeof window !== 'undefined' &&
  'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

function urlBase64ToUint8Array(base64: string): Uint8Array {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from([...raw].map((char) => char.charCodeAt(0)));
}

async function getPublicKey(): Promise<string | null> {
  const res = await fetch(`${API}/api/v1/notifications/push/public-key`, { credentials: 'include' });
  const { data } = await res.json();
  return data.enabled ? data.publicKey : null;
}

async function sendSubscription(subscription: PushSubscription) {
  const json = subscription.toJSON();
  await fetch(`${API}/api/v1/notifications/push/subscriptions`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      app: APP_ID,
      endpoint: json.endpoint,
      keys: { p256dh: json.keys!.p256dh, auth: json.keys!.auth },
      userAgent: navigator.userAgent,
    }),
  });
}

export async function getPushState(): Promise<PushState> {
  if (!isPushSupported()) return 'unsupported';
  if (!(await getPublicKey())) return 'server-off';
  if (Notification.permission === 'denied') return 'denied';
  const registration = await navigator.serviceWorker.getRegistration();
  const subscription = await registration?.pushManager.getSubscription();
  return Notification.permission === 'granted' && subscription ? 'enabled' : 'default';
}

// Chamar SÓ a partir de um clique do utilizador (obrigatório no Safari/iPhone)
export async function enablePush(): Promise<PushState> {
  if (!isPushSupported()) return 'unsupported';
  const publicKey = await getPublicKey();
  if (!publicKey) return 'server-off';

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return permission === 'denied' ? 'denied' : 'default';

  const registration = await navigator.serviceWorker.register('/sw.js');
  await navigator.serviceWorker.ready;

  const subscription =
    (await registration.pushManager.getSubscription()) ??
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey),
    }));

  await sendSubscription(subscription);
  return 'enabled';
}

// Chamar ao arrancar a app (com sessão iniciada) e depois do login. Não pede permissão.
// Mantém a API actualizada se o browser renovar a subscrição ou se outra conta usou este browser.
export async function syncPush(): Promise<void> {
  if (!isPushSupported() || Notification.permission !== 'granted') return;
  const registration = await navigator.serviceWorker.register('/sw.js');
  const subscription = await registration.pushManager.getSubscription();
  if (subscription) await sendSubscription(subscription);
  else await enablePush();   // Permissão dada mas subscrição perdida: recria (não mostra pedido)
}

// Desactivar neste dispositivo. Chamar ANTES de terminar a sessão (ainda com o cookie válido).
export async function disablePush(): Promise<void> {
  if (!isPushSupported()) return;
  const registration = await navigator.serviceWorker.getRegistration();
  const subscription = await registration?.pushManager.getSubscription();
  if (!subscription) return;

  await fetch(`${API}/api/v1/notifications/push/subscriptions/remove`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ endpoint: subscription.endpoint }),
  }).catch(() => {});
  await subscription.unsubscribe();
}
```

Onde chamar:

| Momento | Chamada |
|---|---|
| A app arranca com sessão iniciada / depois do login | `syncPush()` |
| Clique em "Activar notificações" | `enablePush()` |
| Interruptor "Notificações neste dispositivo" desligado | `disablePush()` |
| **Terminar sessão** | `await disablePush()` e **só depois** o logout. Senão a pessoa seguinte no mesmo browser recebe os avisos da anterior |

---

## 10. Quando pedir a permissão

**Nunca** pedir a permissão logo ao abrir a app: os browsers penalizam e a maioria das pessoas recusa. Mostrar primeiro **um cartão da própria app** a explicar o benefício; só o botão desse cartão chama `enablePush()`.

| Projecto | Momento certo | Texto sugerido (secção 2) |
|---|---|---|
| **[APP]** | Depois de enviar o **primeiro reporte** (ecrã de sucesso) e como banner em "Os meus reportes" | "Queres ser avisado quando o problema estiver resolvido?" |
| **[ADMIN]** | **Primeiro acesso** à secção Postos e no ecrã de preferências | "Activa as notificações para saberes logo quando uma máquina deixa de funcionar…" |

Regras:
- Se o utilizador fechar o cartão ("Agora não"), guardar em `localStorage` e só voltar a mostrar passados **14 dias**.
- Estado `denied`: não mostrar o cartão; nas preferências explicar *"Bloqueaste as notificações neste browser. Para activar, muda nas definições do site (🔒 na barra de endereço)."*
- Estado `unsupported` no iPhone: mostrar as instruções da secção 11.
- Estado `server-off`: esconder tudo o que é push (o sino continua a funcionar).

---

## 11. PWA e iPhone [APP]

No **iPhone/iPad**, o Web Push só funciona com a app **instalada no ecrã principal** (iOS 16.4 ou superior). Por isso o checkcadeteapp tem de ser uma **PWA**. No Android e no computador funciona sem instalar.

### 11.1 Manifest (`app/manifest.ts`, App Router)

```ts
import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'CheckCadete',
    short_name: 'CheckCadete',
    description: 'A app dos cadetes da 42 Luanda',
    start_url: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#000000',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/icon-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
```

E no `layout.tsx`: `<link rel="apple-touch-icon" href="/icons/icon-192.png" />` (via `metadata.icons.apple`).

### 11.2 Aviso para iPhone fora do ecrã principal

```ts
const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true;

// iPhone no Safari (não instalado): Web Push indisponível → mostrar instruções em vez do botão
const needsInstallForPush = () => isIos() && !isStandalone();
```

Mostrar, no lugar do botão "Activar notificações": *"No iPhone: toca em Partilhar ⬆️ → Adicionar ao ecrã principal, abre a CheckCadete pelo novo ícone e activa aqui as notificações."*

> **[ADMIN]**: o manifest é opcional (o staff usa sobretudo o computador). Se o quiserem instalar no telemóvel, o mesmo se aplica.

---

## 12. O sino 🔔 (centro de notificações)

### 12.1 Contador

- Ao arrancar: `GET /notifications/unread-count?app=APP|ADMIN`.
- Em tempo real: abrir o stream (12.3) e somar 1 a cada evento `notification`.
- Ao voltar à app (`visibilitychange`): voltar a pedir o contador.

### 12.2 Lista (painel ao tocar no sino)

- `GET /notifications?app=…&page=1&perPage=20` (scroll infinito com `page`).
- Cada item: título, texto, há quanto tempo (hora de Luanda), ponto de "por ler" se `readAt === null`.
- Tocar num item: `POST /notifications/:id/read` e navegar para `url` (se existir).
- Botão **"Marcar todas como lidas"**: `POST /notifications/read-all`.
- Separador ou filtro **"Por ler"**: `unread=true`.
- Tipos desconhecidos (de módulos futuros): mostrar na mesma, com ícone genérico.

### 12.3 Tempo real

```ts
const source = new EventSource(`${API}/api/v1/notifications/stream?app=${APP_ID}`, { withCredentials: true });

source.addEventListener('notification', (e) => {
  const notification: AppNotification = JSON.parse((e as MessageEvent).data);
  addToTop(notification);       // Lista do sino, se estiver carregada
  incrementUnread();
  // Opcional: toast discreto dentro da app (o push do sistema também pode aparecer)
});

source.onerror = () => { /* Mesma estratégia de reconexão dos streams do SGA: fechar, refresh da sessão, reabrir e recarregar o contador */ };
```

Este stream é **por utilizador** e independente do stream do SGA. Abrir **um** por separador, durante toda a sessão.

### 12.4 Abrir a partir de um push (`?notification=…`)

No layout principal (componente cliente):

```ts
useEffect(() => {
  const params = new URLSearchParams(window.location.search);
  const id = params.get('notification');
  if (!id) return;

  fetch(`${API}/api/v1/notifications/${id}/read`, { method: 'POST', credentials: 'include' })
    .finally(() => refreshUnreadCount());

  params.delete('notification');
  const query = params.toString();
  window.history.replaceState(null, '', `${window.location.pathname}${query ? `?${query}` : ''}`);
}, []);
```

---

## 13. Ecrã de preferências

Rota sugerida: **[APP]** `/definicoes/notificacoes` · **[ADMIN]** `/conta/notificacoes`.

1. **Este dispositivo**: interruptor ligado ao estado de `getPushState()`:
   - `enabled` → ligado (desligar = `disablePush()`);
   - `default` → desligado (ligar = `enablePush()`);
   - `denied`, `unsupported`, `server-off` → desactivado, com a explicação da secção 10/11.
   - Botão **"Enviar notificação de teste"** (`POST /notifications/push/test`), visível quando `enabled`.
2. **Que avisos receber**: um interruptor por item de `settings.types` **do próprio frontend** (`type.app === APP_ID`), com `label` e `description`. Desligado = está em `mutedTypes`. Guardar com `PUT /notifications/settings` enviando a lista **completa** de `mutedTypes` (incluindo os do outro frontend, para não os perder).
3. **Horário de silêncio** (sobretudo **[ADMIN]**): dois campos de hora (`22:00`–`07:00`) e "Sem horário de silêncio" (envia os dois a `null`). Nota: *"Neste horário não recebes avisos no dispositivo; continuam no sino 🔔."*

---

## 14. Configuração do Next.js

- O `sw.js` não deve ficar em cache, para as actualizações chegarem logo:

```ts
// next.config.ts
const nextConfig = {
  async headers() {
    return [{
      source: '/sw.js',
      headers: [
        { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
        { key: 'Content-Type', value: 'application/javascript; charset=utf-8' },
      ],
    }];
  },
};
export default nextConfig;
```

- **HTTPS obrigatório** em produção (o push não funciona em HTTP). Em desenvolvimento, `http://localhost` é aceite pelos browsers.
- Todo o código de push corre no **cliente** (`'use client'`); proteger com `isPushSupported()` (não existe `window` no servidor).
- Bibliotecas de PWA (ex.: Serwist) são opcionais. Se usarem uma, garantir que o service worker gerado inclui os eventos `push` e `notificationclick` da secção 8 (há **um só** service worker por site).

---

## 15. Tratamento de erros

| Situação | O que mostrar |
|---|---|
| `GET /push/public-key` com `enabled: false` | Esconder as opções de push (o sino funciona) |
| Permissão recusada (`denied`) | Explicação para reactivar nas definições do site |
| `403` ao registar com `app: 'ADMIN'` | Não deve acontecer (só o painel usa `ADMIN`); verificar o `APP_ID` |
| `400` em `POST /push/test` | `message` (*"…não tem nenhum dispositivo registado…"*): chamar `enablePush()` |
| `503` em `POST /push/test` | *"As notificações não estão disponíveis no servidor."* |
| `400` em `PUT /settings` | `message` (horário incompleto ou tipo desconhecido) |
| `404` em `POST /:id/read` | Ignorar (notificação apagada ou de outra conta) e recarregar a lista |
| Falha de rede ao registar o dispositivo | Tentar de novo no próximo `syncPush()` (é idempotente) |

---

## 16. Como testar

1. **Chrome no computador** (`http://localhost` serve): activar as notificações e carregar em **"Enviar notificação de teste"** → aparece *"Notificações activas"*.
2. **DevTools → Application → Service Workers**: confirmar `sw.js` activo. O botão **Push** envia um push de teste local (texto simples: o service worker mostra-o com o título "CheckCadete").
3. **Fluxo real [APP]**: reportar um problema → no painel, o staff resolve → chega *"✅ O teu reporte #N foi resolvido"* com a app fechada → tocar abre o detalhe e a notificação fica lida no sino.
4. **Fluxo real [ADMIN]**: um cadete reporta um posto como "Não consigo usar" → todo o staff recebe *"🔴 Posto … inutilizável"*.
5. **Android** (Chrome): com a app fechada e o ecrã bloqueado.
6. **iPhone**: no Safari, ver as instruções de instalação; instalada no ecrã principal, activar e repetir o teste 3.
7. **Terminar sessão** e entrar com outra conta no mesmo browser → a primeira conta deixa de receber avisos neste dispositivo.
8. **Silenciar** um tipo → o push não chega, mas a notificação aparece no sino.

---

## 17. Checklist de entrega

**Comum aos dois projectos**
- [ ] `public/sw.js` (secção 8) e ícones (`icon-192`, `icon-512`, `badge-72`)
- [ ] `lib/push.ts` com o `APP_ID` certo (`APP` ou `ADMIN`)
- [ ] `syncPush()` ao arrancar com sessão e depois do login
- [ ] `disablePush()` **antes** do logout
- [ ] Sino 🔔: contador, lista paginada, ler uma, ler todas, filtro "por ler", stream em tempo real
- [ ] Abrir a partir do push: `?notification=…` marca como lida e é retirado do URL
- [ ] Preferências: dispositivo (com teste), tipos do próprio frontend, horário de silêncio
- [ ] Cabeçalhos do `sw.js` no `next.config`
- [ ] Rotas de destino existentes (secção 6)

**[APP]**
- [ ] Manifest PWA e `apple-touch-icon`
- [ ] Pedido de permissão depois do primeiro reporte e em "Os meus reportes" (com "Agora não" de 14 dias)
- [ ] Instruções de instalação no iPhone fora do ecrã principal

**[ADMIN]**
- [ ] Cartão de activação no primeiro acesso à secção Postos
- [ ] Horário de silêncio em destaque nas preferências
