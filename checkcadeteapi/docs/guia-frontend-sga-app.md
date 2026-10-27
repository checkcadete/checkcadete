# Guia de Integração Frontend — Postos dos Clusters e Helpdesk (App dos Cadetes)

**CheckCadete · 42 Luanda**
Destinatários: equipa de frontend do **checkcadeteapp** (aplicação dos cadetes)

Este guia explica **o que o módulo faz**, **como explicá-lo aos cadetes** e **como consumir a API** para construir os ecrãs. O painel do staff tem um guia próprio: [guia-frontend-sga-admin.md](./guia-frontend-sga-admin.md). As notificações (sino 🔔 e avisos push) estão no [guia de notificações](./guia-frontend-notificacoes.md).

---

## Índice

1. [O que é o módulo](#1-o-que-é-o-módulo)
2. [Como explicar ao cadete (linguagem simples)](#2-como-explicar-ao-cadete-linguagem-simples)
3. [Percurso do cadete, do início ao fim](#3-percurso-do-cadete-do-início-ao-fim)
4. [Autenticação e convenções](#4-autenticação-e-convenções)
5. [Modelos de dados](#5-modelos-de-dados)
6. [Tradução dos valores (labels)](#6-tradução-dos-valores-labels)
7. [Endpoints](#7-endpoints)
8. [Tempo real (SSE)](#8-tempo-real-sse)
9. [Fotos: compressão antes de enviar](#9-fotos-compressão-antes-de-enviar)
10. [Ecrãs a construir](#10-ecrãs-a-construir)
11. [Datas, horas e fuso horário](#11-datas-horas-e-fuso-horário)
12. [Tratamento de erros](#12-tratamento-de-erros)
13. [Regras de interface obrigatórias](#13-regras-de-interface-obrigatórias)
14. [Checklist de entrega](#14-checklist-de-entrega)

---

## 1. O que é o módulo

Até agora, um problema numa máquina dos clusters era reportado no canal `#helpdesk-tech` do Slack, misturado com dezenas de outras mensagens. O staff colava um papel no monitor quando a máquina ficava indisponível. Este módulo substitui esse processo:

| Antes | Agora, na app |
|---|---|
| O cadete chegava ao cluster sem saber que máquinas estavam livres ou avariadas | **Mapa de cada cluster** com o estado de cada posto (🟢 / 🟡 / 🔴 / 🔧) e quem está logado, em tempo real |
| Mensagem livre no Slack, sem padrão | **Reporte padronizado**: "Consegues usar a máquina?", categoria, subcategoria, descrição curta e até 3 fotos |
| O mesmo problema reportado por 5 pessoas | **"Também me aconteceu (+1)"**: se o problema já foi reportado, o cadete confirma em vez de repetir |
| Papel colado no monitor | O posto fica **vermelho no mapa de toda a gente**, logo após o reporte |
| Ninguém sabia se já tinha sido resolvido | **Acompanhamento** do reporte: estado, quem está a tratar e o que foi feito. No fim, o cadete confirma se ficou mesmo resolvido |

Cada posto tem um **QR Code colado no monitor**. Ao lê-lo com o telemóvel, a app abre directamente esse posto, sem procurar no mapa.

**Todas as regras são validadas pela API** (duplicados, limites, estados). A app só tem de mostrar a informação, recolher o reporte e apresentar os erros.

---

## 2. Como explicar ao cadete (linguagem simples)

Textos sugeridos para a app:

**Apresentação do módulo**
> Vê no mapa que máquinas estão livres e a funcionar antes de ires para o cluster. Encontraste uma máquina com problema? Lê o QR Code no monitor e reporta em 30 segundos. O staff recebe logo e tu acompanhas a reparação aqui.

**Cores do mapa**
> 🟢 A funcionar · 🟡 Funciona, mas tem um problema (ex.: uma porta USB) · 🔴 Avariada, não uses · 🔧 Em manutenção · ⚪ contorno cinzento = ocupada por alguém

**Antes de reportar**
> Se o problema já foi reportado por outra pessoa, carrega em **"Também me aconteceu"**. Assim o staff sabe que é urgente, sem receber mensagens repetidas.

**Depois de o staff resolver**
> Vais receber um pedido para confirmar se ficou resolvido. Se o problema continuar, carrega em **"Ainda não está resolvido"** e o reporte volta para o staff. Se não responderes em 48 horas, o reporte fecha sozinho.

---

## 3. Percurso do cadete, do início ao fim

```
Abrir "Postos" ─► escolher cluster ─► mapa em tempo real
                                          │
                     tocar num posto ◄────┘        (ou ler o QR Code no monitor)
                          │
            ┌─────────────┴──────────────┐
   problema já reportado?           sem problemas reportados
            │                              │
  "Também me aconteceu (+1)"        "Reportar problema"
                                           │
                     Consegues usar? → Categoria → Subcategoria → Descrição → Fotos → Enviar
                                           │
                       posto muda de cor no mapa (para toda a gente)
                                           │
                 "Os meus reportes": Aberto → Em análise → Em reparação → Resolvido
                                           │
                    "Ficou resolvido?"  Sim → Fechado    Não → volta a Aberto
```

---

## 4. Autenticação e convenções

- **Base URL:** `{API}/api/v1/workstations`
- **Autenticação:** a mesma da app: cookie `access_token` e o fluxo de refresh existente. Pedidos com `credentials: 'include'` / `withCredentials: true`.
- **Permissões:** qualquer utilizador autenticado (STUDENT, STAFF, ADMIN). Os endpoints em `/workstations/admin/...` são só para o staff e devolvem `403` a um cadete. **Não** os chamar na app.
- **Respostas:** JSON. Sucesso com `{ success: true, data, ... }`. Algumas acções trazem também `message` (em português, pronta a mostrar como confirmação).
- **Paginação** (listas): query `page` (≥1, default 1) e `perPage` (1–100, default 30). A resposta inclui:

```json
"pagination": { "page": 1, "perPage": 30, "total": 5, "totalPages": 1, "hasNextPage": false, "hasPreviousPage": false }
```

- **Mensagens de erro** já vêm **em português** e podem ser mostradas directamente.
- **Documentação interactiva:** `{API}/api/v1/docs`, secção **Postos e Helpdesk**.

---

## 5. Modelos de dados

### 5.1 Cluster (`WsClusterSummary`)

```ts
type WsHealth = 'OK' | 'DEGRADED' | 'DOWN' | 'MAINTENANCE';

interface WsClusterSummary {
  id: string;
  name: string;                 // "Angola Norte"
  slug: string;                 // "angola-norte"
  location: string | null;      // Zona do edifício, ex.: "Zona 9"
  description: string | null;
  sortOrder: number;            // Ordem de apresentação (já vem ordenado)
  layout: Record<string, unknown> | null; // Metadados do mapa (ver 10.2)

  totalWorkstations: number;
  health: Record<WsHealth, number>; // Nº de postos em cada estado
  occupied: number;             // Postos com alguém logado
  available: number;            // Livres E a funcionar (OK ou DEGRADED) → o número que interessa ao cadete
}
```

### 5.2 Posto no mapa (`WsMapWorkstation`)

```ts
interface WsOccupancy {
  occupied: boolean;
  login: string | null;   // Login da Intra de quem está no posto
  since: string | null;   // ISO (UTC): início da sessão
}

interface WsIssue {         // Problema activo no posto (sem identificar quem reportou)
  id: string;               // id do ticket (para o "+1")
  number: number;           // #123
  category: WsTicketCategory;
  subcategory: string | null;
  impact: 'PARTIAL' | 'BLOCKING';
  status: WsTicketStatus;
  confirmationsCount: number; // Quantos cadetes confirmaram (+1)
  createdAt: string;
}

interface WsMapWorkstation {
  id: string;
  host: string;            // "c2r5s7" = cluster 2, fila 5, lugar 7 (nome da máquina na Intra)
  label: string | null;    // Nome amigável, se o staff definir
  row: number | null;      // Fila
  seat: number | null;     // Lugar na fila
  posX: number | null;     // Posição no desenho do cluster, em % (0–100), se o staff definir
  posY: number | null;
  health: WsHealth;
  maintenanceNote: string | null; // Só quando MAINTENANCE (ex.: "Troca de ecrã; volta amanhã")
  occupancy: WsOccupancy;
  issues: WsIssue[];
}
```

### 5.3 Posto em detalhe (`WsWorkstationDetail`)

Devolvido por `GET /:workstationId` e `GET /qr/:qrToken`:

```ts
interface WsWorkstationDetail {
  id: string;
  host: string;
  label: string | null;
  row: number | null;
  seat: number | null;
  health: WsHealth;
  maintenanceNote: string | null;
  cluster: { id: string; name: string; location: string | null };
  occupancy: WsOccupancy;
  issues: WsIssue[];
}
```

### 5.4 Catálogo de problemas (`WsCatalog`)

```ts
interface WsCatalog {
  impacts: { value: 'PARTIAL' | 'BLOCKING'; question: string; answer: string }[];
  categories: {
    value: WsTicketCategory;
    subcategories: string[];       // Pode ser vazia (OTHER)
    descriptionRequired: boolean;  // true em OTHER
  }[];
}
```

### 5.5 Reporte (`WsTicket`)

```ts
type WsTicketCategory =
  | 'PERIPHERALS' | 'DISPLAY' | 'NETWORK' | 'LOGIN_SESSION'
  | 'SYSTEM_SOFTWARE' | 'HARDWARE' | 'FURNITURE_POWER' | 'OTHER';

type WsTicketStatus =
  | 'OPEN' | 'ACKNOWLEDGED' | 'IN_PROGRESS' | 'WAITING_PARTS'
  | 'RESOLVED' | 'CLOSED' | 'REJECTED';

interface WsTicket {
  id: string;
  number: number;               // Mostrar como "#123"
  workstationId: string;
  category: WsTicketCategory;
  subcategory: string | null;
  impact: 'PARTIAL' | 'BLOCKING';
  description: string | null;
  status: WsTicketStatus;
  recurrent: boolean;           // O mesmo problema já tinha sido resolvido neste posto há menos de 7 dias
  confirmationsCount: number;
  rootCause: WsRootCause | null;   // Causa real, indicada pelo staff ao resolver
  resolutionNote: string | null;   // O que o staff fez
  rejectReason: string | null;     // Motivo, se REJECTED
  acknowledgedAt: string | null;
  resolvedAt: string | null;
  closedAt: string | null;
  createdAt: string;
  updatedAt: string;
}
```

Em `GET /me/tickets`, cada item traz também `workstation: { id, host, label, health, cluster: { id, name } }`.

### 5.6 Reporte em detalhe (`WsTicketDetail`)

```ts
interface WsUserSummary { id: string; login: string; displayName: string; imageUrl: string | null }

interface WsTicketDetail extends WsTicket {
  isReporter: boolean;          // true = fui eu que reportei (só eu posso confirmar a reparação)
  workstation: { id: string; host: string; label: string | null; health: WsHealth; cluster: { id: string; name: string } };
  assignee: WsUserSummary | null; // Membro do staff que está a tratar
  attachments: {
    id: string;
    contentType: string;
    sizeBytes: number;
    createdAt: string;
    url: string;                // Link temporário (1 hora). Não guardar; voltar a pedir o detalhe.
  }[];
  events: WsTicketEvent[];      // Linha do tempo (sem notas internas do staff)
}

type WsTicketEventType =
  | 'CREATED' | 'STATUS_CHANGED' | 'ASSIGNED' | 'COMMENT'
  | 'CONFIRMED' | 'VERIFIED' | 'REOPENED' | 'AUTO_CLOSED';

interface WsTicketEvent {
  id: string;
  type: WsTicketEventType;
  fromStatus: WsTicketStatus | null;
  toStatus: WsTicketStatus | null;
  comment: string | null;
  actor: WsUserSummary | null;  // null = automático (sistema) ou outro cadete (não identificado)
  createdAt: string;
}
```

---

## 6. Tradução dos valores (labels)

### Estado do posto (`WsHealth`)

| Valor | Label | Cor sugerida |
|---|---|---|
| `OK` | A funcionar | Verde |
| `DEGRADED` | Funciona com limitações | Amarelo |
| `DOWN` | Avariado | Vermelho |
| `MAINTENANCE` | Em manutenção | Azul ou cinzento, com ícone 🔧 |

A ocupação é independente do estado: um posto pode estar 🟢 e ocupado. Sugestão: a cor de fundo indica o estado e um contorno ou ícone de pessoa indica a ocupação.

### Impacto (`impact`) — a pergunta "Consegues usar a máquina?"

| Valor | Resposta mostrada |
|---|---|
| `PARTIAL` | Sim, com limitação |
| `BLOCKING` | Não |

### Categorias e subcategorias

| Categoria | Label | Subcategorias |
|---|---|---|
| `PERIPHERALS` | Teclado, rato e periféricos | `KEYBOARD` Teclado · `MOUSE` Rato · `HEADPHONES` Auscultadores · `USB_PORT` Porta USB · `WEBCAM` Câmara |
| `DISPLAY` | Ecrã | `NO_SIGNAL` Sem imagem · `FLICKERING` Imagem a piscar · `DEAD_PIXELS` Píxeis mortos · `BROKEN_SCREEN` Ecrã partido · `CABLE` Cabo de vídeo |
| `NETWORK` | Rede / Internet | `NO_INTERNET` Sem internet · `SLOW` Internet lenta · `CABLE` Cabo de rede |
| `LOGIN_SESSION` | Login e sessão | `LOGIN_LOOP` Volta sempre ao login · `SESSION_LOCKED` Sessão bloqueada · `HOME_FULL` Home cheio · `CANNOT_LOGOUT` Não consigo sair |
| `SYSTEM_SOFTWARE` | Sistema e programas | `FROZEN` Bloqueia/congela · `SLOW` Muito lento · `MISSING_SOFTWARE` Falta um programa · `UPDATE_STUCK` Actualização presa |
| `HARDWARE` | Computador | `NO_POWER` Não liga · `NOISE` Barulho estranho · `OVERHEATING` Aquece muito · `RANDOM_REBOOT` Reinicia sozinho |
| `FURNITURE_POWER` | Cadeira, mesa ou tomada | `CHAIR` Cadeira · `DESK` Mesa · `POWER_SOCKET` Tomada |
| `OTHER` | Outro | — (descrição obrigatória) |

A lista oficial vem de `GET /catalog`. Use esta tabela só para os textos; se o catálogo trouxer uma subcategoria sem tradução, mostre o valor tal como vem.

### Estado do reporte (`WsTicketStatus`)

| Valor | Label para o cadete |
|---|---|
| `OPEN` | Aberto (à espera do staff) |
| `ACKNOWLEDGED` | Em análise |
| `IN_PROGRESS` | Em reparação |
| `WAITING_PARTS` | À espera de peças |
| `RESOLVED` | Resolvido. Confirma se ficou bem |
| `CLOSED` | Fechado |
| `REJECTED` | Não aceite (ver motivo) |

### Causa real (`rootCause`), mostrada quando o reporte é resolvido

| Valor | Label |
|---|---|
| `CABLE_CONNECTION` | Cabo ou ligação solta |
| `PERIPHERAL_REPLACED` | Periférico substituído |
| `HARDWARE_REPAIRED` | Componente reparado |
| `HARDWARE_REPLACED` | Componente substituído |
| `OS_REINSTALLED` | Sistema reinstalado |
| `SOFTWARE_FIXED` | Programa corrigido |
| `NETWORK_INFRA` | Problema na rede do edifício |
| `ACCOUNT_SESSION` | Problema na conta/sessão |
| `FURNITURE_POWER` | Mobiliário ou electricidade |
| `USER_ERROR` | Utilização incorrecta |
| `NO_FAULT_FOUND` | Não foi encontrada avaria |
| `OTHER` | Outro |

### Linha do tempo (`WsTicketEventType`)

| Valor | Texto sugerido |
|---|---|
| `CREATED` | Problema reportado (por ti, se `actor` vier preenchido) |
| `STATUS_CHANGED` | {actor} mudou o estado para {toStatus} (+ `comment`, se houver) |
| `ASSIGNED` | {actor} assumiu o reporte (ou retirou o responsável, se `comment` o disser) |
| `COMMENT` | {actor}: {comment} |
| `CONFIRMED` | Mais um cadete confirmou o problema (+1) |
| `VERIFIED` | Quem reportou confirmou que ficou resolvido |
| `REOPENED` | Quem reportou indicou que o problema continua (+ `comment`) |
| `AUTO_CLOSED` | Fechado automaticamente (sem resposta em 48 h) |

Nos eventos feitos por **outros cadetes** (`CREATED`, `CONFIRMED`, `VERIFIED`, `REOPENED`), a API envia `actor: null`: quem reporta e quem confirma não é identificado perante os outros cadetes. O `actor` só vem preenchido quando foi o próprio cadete ou um membro do staff.

---

## 7. Endpoints

### 7.1 `GET /clusters` — clusters com contagens

Devolve `{ success, data: WsClusterSummary[] }`, já ordenado. Usar `available` como número principal ("12 livres").

### 7.2 `GET /clusters/:clusterId/map` — mapa de um cluster

```ts
{
  success: true,
  data: {
    cluster: { id, name, slug, location, layout, ... },
    totalWorkstations: number,
    health: Record<WsHealth, number>,
    occupied: number,
    available: number,
    workstations: WsMapWorkstation[]   // Ordenados por fila e lugar
  }
}
```

Carregar ao abrir o mapa e manter actualizado com o stream (secção 8).

### 7.3 `GET /qr/:qrToken` — posto pelo QR Code

O QR Code colado no monitor contém o endereço **`{APP_URL}/postos/{qrToken}`**. A app tem de ter esta rota (ver 10.4) e chamar este endpoint com o `qrToken`. Devolve `{ success, data: WsWorkstationDetail }`. Um QR Code antigo ou inválido devolve `404`.

### 7.4 `GET /:workstationId` — posto em detalhe

Igual a 7.3, pelo id do posto (ex.: ao tocar no mapa, se precisar de dados frescos).

### 7.5 `GET /catalog` — categorias para o formulário

Devolve `WsCatalog`. Pode ficar em cache durante a sessão.

### 7.6 `POST /:workstationId/tickets` — reportar

**`multipart/form-data`** (por causa das fotos):

| Campo | Obrigatório | Valor |
|---|---|---|
| `impact` | sim | `PARTIAL` ou `BLOCKING` |
| `category` | sim | Uma das categorias |
| `subcategory` | não | Uma das subcategorias dessa categoria |
| `description` | só em `OTHER` | Texto até 1000 caracteres |
| `photos` | não | Até **3** ficheiros JPEG/PNG/WebP, **máx. 3 MB cada** (repetir o campo `photos`) |

```ts
const form = new FormData();
form.append('impact', impact);
form.append('category', category);
if (subcategory) form.append('subcategory', subcategory);
if (description.trim()) form.append('description', description.trim());
photos.forEach((file) => form.append('photos', file));   // Ficheiros já comprimidos (secção 9)

const res = await fetch(`${API}/api/v1/workstations/${workstationId}/tickets`, {
  method: 'POST', body: form, credentials: 'include',   // NÃO definir Content-Type à mão
});
```

Respostas:

| Status | Significado | O que fazer |
|---|---|---|
| `201` | Reportado. `data` é o `WsTicket`; `message` traz o número | Mostrar `message` e abrir o detalhe do reporte |
| `409` com `ticketId` | **Este problema já foi reportado** neste posto | Mostrar `message` e oferecer **"Também me aconteceu"** (chamar 7.7 com `ticketId`) |
| `409` sem `ticketId` | O posto está em manutenção | Mostrar `message` |
| `429` | Limite de 5 reportes por hora | Mostrar `message` |
| `400` | Subcategoria inválida, `OTHER` sem descrição, foto com tipo/tamanho errado | Mostrar `message` |

Corpo do `409` de duplicado:

```json
{ "statusCode": 409, "message": "Este problema já foi reportado (#57). Confirme-o em vez de abrir outro.", "ticketId": "cm…", "ticketNumber": 57 }
```

> O duplicado é detectado por **posto + categoria**. Problemas de categorias diferentes no mesmo posto são reportes separados.

### 7.7 `POST /tickets/:ticketId/confirm` — "Também me aconteceu (+1)"

Sem corpo. Devolve `{ success, message, data: { id, number, confirmationsCount } }`.
- `409` *"Já confirmou este problema."* → mostrar o botão como já confirmado.
- `400` se foi o próprio cadete que reportou ou se o problema já não está em aberto.

### 7.8 `GET /me/tickets` — os meus reportes

Query: `status` (opcional), `page`, `perPage`. Lista paginada de `WsTicket` com `workstation`, do mais recente para o mais antigo.

Para o aviso "tens reportes para confirmar": `GET /me/tickets?status=RESOLVED&perPage=10`.

### 7.9 `GET /tickets/:ticketId` — detalhe

`WsTicketDetail`. Acessível a quem reportou e a quem fez "+1"; para outros devolve `404`. Os links das fotos expiram numa hora: voltar a pedir o detalhe sempre que o ecrã abre.

### 7.10 `POST /tickets/:ticketId/verify` — confirmar a reparação

Só para quem reportou (`isReporter`) e só quando `status === 'RESOLVED'`.

```json
{ "fixed": true }
{ "fixed": false, "comment": "O rato voltou a falhar passado uma hora." }
```

- `fixed: true` → `CLOSED`.
- `fixed: false` → volta a `OPEN` e o posto volta à cor anterior no mapa.
- `403` se não foi o cadete que reportou; `400` se o reporte não está `RESOLVED`; `409` se o estado mudou entretanto (recarregar).

### 7.11 `GET /stream` — actualizações em tempo real

Ver secção 8.

---

## 8. Tempo real (SSE)

O mapa actualiza-se sozinho através de **Server-Sent Events**:

```
GET {API}/api/v1/workstations/stream?clusterId={id}
```

Sem `clusterId` recebe os eventos de todos os clusters (útil na lista de clusters).

| Evento | `data` | O que fazer |
|---|---|---|
| `health` | `{ workstationId, clusterId, health, activeIssues }` | Mudar a cor do posto. Se `activeIssues` mudou, voltar a pedir o mapa (ou o detalhe do posto aberto) para ter os `issues` |
| `occupancy` | `{ workstationId, clusterId, occupied, login, since }` | Actualizar a ocupação do posto e os contadores `occupied`/`available` |
| `ticket` | `{ ticketId, ticketNumber, workstationId, clusterId, action, status, confirmationsCount, assigneeId }` | Um reporte mudou (`action` = tipo de evento da linha do tempo, secção 6). Se for um dos **meus reportes** ou o **detalhe aberto**, voltar a pedi-lo; no painel do posto aberto, actualizar o "+N" com `confirmationsCount` |
| `heartbeat` | `{ at }` | Nada (mantém a ligação aberta, a cada 25 s) |

O evento `ticket` não traz conteúdo (comentários, nomes): é só um sinal para voltar a pedir os dados. As notas internas do staff nunca são anunciadas aos cadetes.

A ocupação vem da Intra, que é lida a cada 2 minutos: um login pode demorar até 2 minutos a aparecer no mapa.

```ts
function openStream(clusterId: string, onEvent: (type: string, data: any) => void) {
  const url = `${API}/api/v1/workstations/stream?clusterId=${clusterId}`;
  const source = new EventSource(url, { withCredentials: true });

  source.addEventListener('health', (e) => onEvent('health', JSON.parse((e as MessageEvent).data)));
  source.addEventListener('occupancy', (e) => onEvent('occupancy', JSON.parse((e as MessageEvent).data)));
  source.addEventListener('ticket', (e) => onEvent('ticket', JSON.parse((e as MessageEvent).data)));

  source.onerror = async () => {
    // A ligação caiu (rede, servidor reiniciado ou sessão expirada).
    source.close();
    await refreshSessionIfNeeded();     // Fluxo de refresh já existente na app
    setTimeout(() => {
      reloadMap();                      // Pode ter perdido eventos enquanto esteve desligado
      openStream(clusterId, onEvent);
    }, 3000);
  };

  return () => source.close();          // Chamar ao sair do ecrã
}
```

Regras:
- **Fechar o stream** ao sair do ecrã do mapa e quando a app vai para segundo plano (`visibilitychange`); ao voltar, **recarregar o mapa** e reabrir.
- Se o browser não suportar `EventSource`, recarregar o mapa a cada 60 segundos.

---

## 9. Fotos: compressão antes de enviar

As fotos tiradas pelo telemóvel têm 3 a 8 MB. A API aceita no máximo **3 MB por foto**, e a escola paga o armazenamento. **Comprimir sempre no cliente** para cerca de 200–400 KB:

```ts
async function compressImage(file: File, maxSide = 1600, quality = 0.8): Promise<File> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

  const blob: Blob = await new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('compress'))), 'image/jpeg', quality));

  return new File([blob], file.name.replace(/\.\w+$/, '.jpg'), { type: 'image/jpeg' });
}
```

- Input: `<input type="file" accept="image/*" capture="environment" multiple>` (abre a câmara traseira no telemóvel).
- Fotos **HEIC** (iPhone) que o browser não consiga abrir: mostrar *"Formato não suportado. Tira a foto pela app ou envia em JPEG."*
- Mostrar miniaturas antes de enviar, com opção de remover. Máximo 3.
- As fotos são opcionais: nunca bloquear o envio por falta de foto.

---

## 10. Ecrãs a construir

### 10.1 Postos — lista de clusters (`/postos`)

- Um cartão por cluster: `name`, `location`, **"`available` livres"** (destaque), `occupied` ocupados e um pequeno resumo de cores (`health.DOWN` avariados, etc.).
- Stream sem `clusterId` para manter os números actualizados (ou recarregar a lista a cada 60 s).
- Botão **"Ler QR Code"** (abre a câmara; o QR contém um URL da própria app).
- Atalho para **"Os meus reportes"**, com um badge se houver reportes `RESOLVED` por confirmar.

### 10.2 Mapa do cluster (`/postos/cluster/[clusterId]`)

- Desenhar os postos:
  - Se o posto tiver `posX`/`posY`, posicioná-lo em % sobre o desenho do cluster.
  - Caso contrário, **grelha por `row` (linhas) e `seat` (colunas)**. O host `c2r5s7` é a fila 5, lugar 7.
  - Postos sem `row`/`seat`: listá-los no fim, por `host`.
- Cada posto: cor pelo `health`, indicação de ocupado, e um ponto/contador se tiver `issues`.
- Legenda das cores no topo e um filtro rápido **"Só livres e a funcionar"**.
- Tocar num posto abre o painel 10.3.
- Mostrar `host` (ou `label`) no posto. Em ecrãs pequenos, permitir zoom/scroll horizontal.

### 10.3 Painel do posto (folha inferior)

- `host`/`label`, cluster, estado (label + cor), `maintenanceNote` se em manutenção.
- Ocupação: *"Ocupado por {login} desde {hora}"* ou *"Livre"*.
- **Problemas reportados** (`issues`): para cada um, categoria + subcategoria, impacto, estado, *"{confirmationsCount} confirmações"*, há quanto tempo, e o botão **"Também me aconteceu"**.
- Botão **"Reportar outro problema"** (ou **"Reportar problema"** se não houver `issues`). Desactivado em `MAINTENANCE`, com a explicação.

### 10.4 Entrada pelo QR Code (`/postos/[qrToken]`)

- Rota obrigatória: é o endereço impresso nos QR Codes.
- Chamar `GET /qr/:qrToken` e mostrar o painel 10.3 em ecrã inteiro.
- Se o cadete não tiver sessão: fazer login e **voltar a este endereço**.
- `404` → *"Este QR Code já não é válido. Avisa o staff."*

### 10.5 Reportar (`/postos/[workstationId]/reportar`)

Assistente curto, um passo por ecrã (ou acordeão):

1. **"Consegues usar a máquina?"** → *Sim, com limitação* / *Não* (`impact`).
2. **Categoria** (ícones grandes).
3. **Subcategoria** (se a categoria tiver; com opção "Outro / não sei", que não envia `subcategory`).
4. **Descrição** (opcional; obrigatória em "Outro"). Placeholder: *"O que aconteceu? O que já tentaste?"*
5. **Fotos** (opcional, até 3, comprimidas).
6. **Resumo e enviar.**

Antes do passo 1, se o posto já tiver `issues`, mostrá-los: *"Já foi reportado: Rato (Não funciona). É o mesmo problema?"* → "Também me aconteceu" / "Não, é outro".

Depois de enviar: mensagem de sucesso com o número (`#123`) e ir para o detalhe (10.7).

### 10.6 Os meus reportes (`/postos/reportes`)

- Lista: `#number`, posto (`workstation.host`), categoria, estado (chip com cor), data.
- Separadores **Em aberto** (OPEN, ACKNOWLEDGED, IN_PROGRESS, WAITING_PARTS), **Para confirmar** (RESOLVED) e **Histórico** (CLOSED, REJECTED).
- `recurrent: true` → etiqueta *"Problema repetido"*.

### 10.7 Detalhe do reporte (`/postos/reportes/[ticketId]`)

- Cabeçalho: `#number`, posto e cluster, categoria, impacto, estado.
- Quem está a tratar: `assignee.displayName` (ou *"Ainda sem responsável"*).
- Descrição e fotos (abrir em ecrã inteiro).
- **Linha do tempo** (`events`, labels da secção 6).
- Se `RESOLVED`: mostrar causa (`rootCause`) e `resolutionNote`, e, **só se `isReporter`**, o cartão **"Ficou resolvido?"** → *Sim* / *Ainda não* (com caixa de comentário). Chama 7.10.
- Se `REJECTED`: mostrar `rejectReason`.

---

## 11. Datas, horas e fuso horário

Todas as datas chegam em **UTC** (`"2026-10-14T13:46:06.082Z"`). Mostrar **sempre em hora de Luanda**:

```ts
const formatLuanda = (iso: string) =>
  new Intl.DateTimeFormat('pt-PT', {
    timeZone: 'Africa/Luanda', dateStyle: 'short', timeStyle: 'short',
  }).format(new Date(iso));

const sinceLabel = (iso: string) => {            // "há 25 min", "há 3 h", "há 2 dias"
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (minutes < 60) return `há ${minutes} min`;
  if (minutes < 60 * 24) return `há ${Math.round(minutes / 60)} h`;
  return `há ${Math.round(minutes / 1440)} dias`;
};
```

---

## 12. Tratamento de erros

| Status | Significado | O que mostrar |
|---|---|---|
| `400` | Pedido inválido (subcategoria, foto, estado errado) | `message` (string ou array de strings) |
| `401` | Sessão expirada | Fluxo de refresh/login habitual |
| `403` | Sem permissão (ex.: confirmar reparação de um reporte que não é seu) | `message` |
| `404` | Posto, QR Code ou reporte não encontrado | `message` |
| `409` | Duplicado (com `ticketId`), posto em manutenção, já confirmado, estado mudou | `message`; no duplicado, oferecer o "+1" |
| `413` | Foto demasiado grande (antes da validação) | *"Foto demasiado grande. Tenta outra vez."* (comprimir resolve) |
| `429` | Limite de reportes por hora | `message` |
| `5xx` | Erro do servidor | *"Ocorreu um erro. Tenta novamente."* |

```ts
function errorMessage(body: any): string {
  if (Array.isArray(body?.message)) return body.message.join('\n');
  return body?.message ?? 'Ocorreu um erro inesperado.';
}
```

---

## 13. Regras de interface obrigatórias

1. **Mostrar sempre os problemas já reportados antes do formulário** e oferecer o "+1". É isto que evita os duplicados.
2. **Tratar o `409` com `ticketId`** no envio (alguém pode ter reportado entretanto): oferecer o "+1" com esse `ticketId`.
3. **Comprimir as fotos** antes de enviar; nunca enviar o ficheiro original da câmara.
4. **Não identificar quem reportou nem quem confirmou**: a API não o envia a outros cadetes (`actor: null`); a app não deve tentar mostrá-lo.
5. **O cartão "Ficou resolvido?" só aparece a quem reportou** (`isReporter`) e só em `RESOLVED`.
6. **Recarregar o mapa ao voltar ao ecrã** ou após uma falha do stream; não confiar só nos eventos.
7. **Datas em hora de Luanda.**
8. **Desactivar o botão de envio durante o pedido**, para não criar dois reportes com um duplo clique.

---

## 14. Checklist de entrega

- [ ] Lista de clusters com "livres", ocupados e avariados
- [ ] Mapa do cluster: grelha por fila/lugar (ou posição `posX`/`posY`), cores, ocupação, legenda e filtro "só livres"
- [ ] Stream SSE no mapa, com fecho ao sair, reconexão e recarregamento
- [ ] Evento `ticket`: actualizar "+N", "Os meus reportes" e o detalhe aberto sem recarregar
- [ ] Painel do posto: estado, ocupação, problemas activos, "+1", reportar
- [ ] Rota `/postos/[qrToken]` (endereço dos QR Codes), com retorno após login
- [ ] Botão "Ler QR Code"
- [ ] Assistente de reporte: impacto → categoria → subcategoria → descrição → fotos (comprimidas) → enviar
- [ ] Tratamento do `409` duplicado (oferecer "+1"), do `409` de manutenção e do `429`
- [ ] Os meus reportes (em aberto / para confirmar / histórico) com badge de "para confirmar"
- [ ] Detalhe do reporte: fotos, linha do tempo, causa e resolução, "Ficou resolvido?"
- [ ] Labels da secção 6 e datas em hora de Luanda

**Testes sugeridos** (com a equipa de backend, em ambiente de testes):
- [ ] Reportar um posto → muda de cor no mapa de outro telemóvel sem recarregar
- [ ] Dois cadetes reportam o mesmo problema → o segundo recebe a oferta de "+1"
- [ ] Foto de 8 MB tirada pela câmara → é comprimida e o envio funciona
- [ ] Staff resolve → o cadete vê "Ficou resolvido?"; "Ainda não" reabre e o posto volta a vermelho
- [ ] Ler o QR Code sem sessão iniciada → login → volta ao posto
- [ ] Deixar o mapa aberto 10 minutos → a ocupação continua a actualizar
