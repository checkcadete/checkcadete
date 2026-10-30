# Guia de Integração Frontend — Postos dos Clusters e Helpdesk (Painel do Staff)

**CheckCadete · 42 Luanda**
Destinatários: equipa de frontend do **checkcadeteadmin** (painel de administração)

Este guia explica **o que o módulo faz**, **como explicá-lo ao staff** e **como consumir a API** para construir os ecrãs. A app dos cadetes tem um guia próprio: [guia-frontend-sga-app.md](./guia-frontend-sga-app.md). Convém ler as secções 1 a 3, 5 e 6 desse guia, porque descrevem o que o cadete vê e os labels comuns. As notificações (sino 🔔 e avisos push) estão no [guia de notificações](./guia-frontend-notificacoes.md).

---

## Índice

1. [O que é o módulo e o papel do staff](#1-o-que-é-o-módulo-e-o-papel-do-staff)
2. [Como explicar ao staff (linguagem simples)](#2-como-explicar-ao-staff-linguagem-simples)
3. [Configuração inicial obrigatória](#3-configuração-inicial-obrigatória)
4. [O ciclo de vida de um ticket](#4-o-ciclo-de-vida-de-um-ticket)
5. [Autenticação, permissões e convenções](#5-autenticação-permissões-e-convenções)
6. [Modelos de dados](#6-modelos-de-dados)
7. [Tradução dos valores (labels)](#7-tradução-dos-valores-labels)
8. [Endpoints](#8-endpoints)
9. [Relatórios](#9-relatórios)
10. [Tempo real (SSE)](#10-tempo-real-sse)
11. [Ecrãs a construir](#11-ecrãs-a-construir)
12. [Datas, horas e fuso horário](#12-datas-horas-e-fuso-horário)
13. [Tratamento de erros](#13-tratamento-de-erros)
14. [Regras de interface obrigatórias](#14-regras-de-interface-obrigatórias)
15. [Checklist de entrega](#15-checklist-de-entrega)

---

## 1. O que é o módulo e o papel do staff

O módulo substitui o canal `#helpdesk-tech` do Slack e os papéis colados nos monitores por um sistema organizado de **gestão dos postos dos clusters e de helpdesk técnico**.

| Tema | O que o sistema faz sozinho | O que o staff faz no painel |
|---|---|---|
| Postos dos clusters | Descobre os postos a partir das sessões da Intra (hosts `c2r5s7`) | Associa cada cluster ao prefixo (`c2`) e importa os postos; imprime os QR Codes |
| Ocupação | Lê as sessões da Intra a cada 2 min e mostra quem está em cada posto | Nada |
| Estado do posto (🟢/🟡/🔴/🔧) | Calcula a cor a partir dos tickets activos e da manutenção | Põe/retira postos de manutenção |
| Reportes dos cadetes | Recusa duplicados (o cadete faz "+1"), limita 5 reportes/hora, marca reincidências | Atende a fila, atribui, comenta, resolve ou rejeita |
| Resolução | Pede ao cadete que confirme; fecha sozinho ao fim de 48 h sem resposta | Indica a **causa real** e o que foi feito (obrigatório) |
| Avarias não reportadas | Marca como **suspeito** um posto com muitos logins de poucos minutos, ou parado há 5 dias com o cluster cheio | Verifica o posto; abre um ticket ou descarta o alerta |
| Fotos | Guarda-as e apaga-as 90 dias depois de o ticket fechar | Nada |
| Relatórios | Fotografia horária de cada cluster; indicadores, SLA, tipos de avaria, postos problemáticos | Consulta e exporta em CSV |

**Todas as regras são validadas pela API.** O painel só tem de mostrar a informação, recolher as decisões do staff e apresentar os erros.

---

## 2. Como explicar ao staff (linguagem simples)

**O que mudou**
> Os cadetes deixam de reportar avarias no Slack. Reportam na app CheckCadete, lendo o QR Code colado no monitor. Cada problema chega aqui como um ticket com o posto, a categoria, fotos e o número de cadetes afectados. A máquina fica logo a vermelho ou amarelo no mapa de toda a gente: já não é preciso colar papéis.

**O dia-a-dia**
> Abrir a **Fila**. Os tickets mais urgentes estão no topo (máquinas inutilizáveis, mais confirmações, mais antigos). Carregar em **Assumir**, tratar, e no fim **Resolver**, indicando a causa real e o que foi feito. O cadete recebe um pedido para confirmar a reparação.

**Porque é que a causa real é obrigatória**
> O cadete diz o **sintoma** ("sem internet"); o staff diz a **causa** ("cabo solto"). É isto que permite saber, no fim do mês, o que avaria mais e o que comprar.

**Postos suspeitos**
> O sistema vê quando vários cadetes entram numa máquina e saem em menos de 3 minutos: normalmente quer dizer que não funciona e ninguém reportou. Estes postos aparecem como **suspeitos** só para o staff. Se estiver tudo bem, carregar em **Descartar alerta**.

---

## 3. Configuração inicial obrigatória

Sem estes passos o mapa da app fica vazio.

1. **Clusters.** Já existem 4, com o **prefixo dos hosts na Intra** (`hostPrefix`) predefinido pelas migrações: *Angola Norte* (`c1`), *Angola Sul* (`c2`), *Luanda* (`c3`) e *Baía de Luanda* (`c4`). Falta só indicar a **zona do edifício** (`location`, ex.: "Zona 9"); o prefixo pode ser alterado se mudar. → `PATCH /clusters/:clusterId`
2. **Ver os postos descobertos.** A API lê a Intra a cada 2 minutos; ao fim de algumas horas de uso dos clusters, a lista fica completa. → `GET /discovered-hosts` (cada host traz o cluster sugerido pelo prefixo)
3. **Importar.** Um botão por cluster: regista todos os hosts descobertos com esse prefixo, com fila e lugar. → `POST /clusters/:clusterId/import-discovered`. Pode repetir-se mais tarde: só importa os que faltam.
4. **Postos que nunca foram usados** (não aparecem na Intra): registar à mão. → `POST /workstations`
5. **Imprimir os QR Codes** (folha por cluster) e colá-los nos monitores. → ver 11.9
6. (Opcional) **Ajustar o desenho do mapa**: posição de cada posto (`posX`, `posY`) e `layout` do cluster. → ver 11.10

---

## 4. O ciclo de vida de um ticket

```
               cadete reporta
                     │
                   OPEN ──────────────► REJECTED (motivo obrigatório; pode ser reaberto → OPEN)
                     │ assumir / mudar estado
                     ▼
             ACKNOWLEDGED ◄──► IN_PROGRESS ◄──► WAITING_PARTS
                     │              │                 │
                     └──────────────┴─────────────────┘
                                    │ resolver (causa real + resolução obrigatórias)
                                    ▼
                                RESOLVED ──► cadete: "ficou bem" ──► CLOSED
                                    │        sem resposta em 48 h ─► CLOSED (automático)
                                    └─────── cadete: "ainda não" ──► OPEN
```

- **Tickets activos** (contam para a cor do posto): `OPEN`, `ACKNOWLEDGED`, `IN_PROGRESS`, `WAITING_PARTS`.
- **Cor do posto**: algum ticket activo `BLOCKING` → 🔴 `DOWN`; só tickets `PARTIAL` → 🟡 `DEGRADED`; nenhum → 🟢 `OK`. A manutenção (🔧) e a desactivação prevalecem.
- **Transições permitidas ao staff**: vêm em `allowedTransitions` no detalhe do ticket. Mostrar **só** esses botões.
- **Assumir** um ticket `OPEN` passa-o a `ACKNOWLEDGED`. Mudar para `ACKNOWLEDGED`, `IN_PROGRESS` ou `WAITING_PARTS` sem responsável atribui-o a quem fez a mudança.
- **Primeira resposta** (para o SLA): a primeira vez que o ticket sai de `OPEN` ou é atribuído.
- **Reincidência** (`recurrent`): o mesmo posto e categoria foram resolvidos há menos de 7 dias. O detalhe traz o ticket anterior (`previousTicket`).

---

## 5. Autenticação, permissões e convenções

- **Base URL:** `{API}/api/v1/workstations/admin`
- **Autenticação:** a mesma do resto do painel: cookie `access_token` (com o fluxo de refresh). Pedidos com `credentials: 'include'` / `withCredentials: true`.
- **Permissões:** todos os endpoints `/workstations/admin/...` são para **STAFF** ou **ADMIN**. `403` para outros papéis → esconder a secção **Postos** no menu.
- O painel pode também usar os endpoints da app (`{API}/api/v1/workstations/...`: mapa, stream, catálogo), que aceitam STAFF e ADMIN.
- **Paginação:** `page` (≥1, default 1) e `perPage` (1–100, default 30). Resposta:

```json
"pagination": { "page": 1, "perPage": 30, "total": 12, "totalPages": 1, "hasNextPage": false, "hasPreviousPage": false }
```

- **Identificação de pessoas:** pelo **login** da Intra (ex.: `jdoe`). Para atribuir um ticket a outro membro do staff, este tem de ter feito login na CheckCadete pelo menos uma vez.
- **Resumo de utilizador** (`WsUserSummary`), presente em várias respostas:

```ts
interface WsUserSummary { id: string; login: string; displayName: string; imageUrl: string | null }
```

- **Mensagens de erro** em português, prontas a mostrar.
- **Documentação interactiva:** `{API}/api/v1/docs`, secções **Postos e Helpdesk (staff)** e **Postos e Helpdesk (relatórios)**.

---

## 6. Modelos de dados

Os tipos `WsHealth`, `WsTicketCategory`, `WsTicketStatus`, `WsIssue`, `WsOccupancy` e `WsTicketEvent` estão no [guia da app, secção 5](./guia-frontend-sga-app.md#5-modelos-de-dados).

### 6.1 Cluster (`WsCluster`)

```ts
interface WsCluster {
  id: string;
  name: string;               // "Angola Norte"
  slug: string;               // "angola-norte"
  hostPrefix: string | null;  // "c2" → hosts c2r5s7. Necessário para importar os postos
  location: string | null;    // "Zona 9"
  description: string | null;
  sortOrder: number;
  active: boolean;            // false = escondido na app
  layout: Record<string, unknown> | null; // Livre, para o desenho do mapa (ver 11.10)
  createdAt: string;
  updatedAt: string;
}
```

`GET /clusters` acrescenta a cada cluster: `totalWorkstations`, `health` (nº por estado), `occupied` e `available`.

### 6.2 Posto (`WsWorkstationAdmin`)

```ts
type WsSuspectReason = 'SHORT_SESSIONS' | 'IDLE_WHILE_BUSY';

interface WsWorkstationAdmin {
  id: string;
  host: string;                  // "c2r5s7"
  clusterId: string;
  cluster: { id: string; name: string };
  label: string | null;
  row: number | null;
  seat: number | null;
  posX: number | null;           // % (0–100) no desenho do cluster
  posY: number | null;
  health: WsHealth | 'RETIRED';
  inMaintenance: boolean;
  maintenanceNote: string | null;
  active: boolean;               // false = desactivado (RETIRED)
  qrToken: string;
  qrUrl: string | null;          // Endereço a pôr no QR Code (null se APP_FRONTEND_URL não estiver configurado na API)
  assetTag: string | null;       // Nº de inventário
  notes: string | null;          // Notas internas
  suspect: boolean;
  suspectReason: WsSuspectReason | null;
  suspectSince: string | null;
  suspectDismissedAt: string | null;
  occupancy: WsOccupancy;        // Só na listagem
  activeTickets: number;         // Só na listagem
  createdAt: string;
  updatedAt: string;
}
```

### 6.3 Ticket na fila (`WsTicketRow`)

```ts
interface WsTicketRow {
  id: string;
  number: number;
  workstationId: string;
  workstation: { id: string; host: string; label: string | null; health: WsHealth; cluster: { id: string; name: string } };
  reporterId: string;
  reporter: WsUserSummary | null;
  assigneeId: string | null;
  assignee: WsUserSummary | null;
  category: WsTicketCategory;
  subcategory: string | null;
  impact: 'PARTIAL' | 'BLOCKING';
  description: string | null;
  status: WsTicketStatus;
  recurrent: boolean;
  previousTicketId: string | null;
  confirmationsCount: number;
  rootCause: WsRootCause | null;
  resolutionNote: string | null;
  rejectReason: string | null;
  acknowledgedAt: string | null;
  resolvedAt: string | null;
  resolvedById: string | null;
  closedAt: string | null;
  createdAt: string;
  updatedAt: string;
  _count: { attachments: number };   // Nº de fotos (ícone 📷 na fila)
}
```

### 6.4 Ticket em detalhe (`WsTicketAdminDetail`)

```ts
interface WsTicketAdminDetail extends Omit<WsTicketRow, '_count' | 'workstation'> {
  workstation: WsTicketRow['workstation'] & { assetTag: string | null; notes: string | null };
  resolvedBy: WsUserSummary | null;
  previousTicket: {                         // Só se recurrent
    id: string; number: number; rootCause: WsRootCause | null; resolutionNote: string | null; resolvedAt: string | null;
  } | null;
  allowedTransitions: WsTicketStatus[];     // Botões de estado a mostrar
  attachments: { id: string; contentType: string; sizeBytes: number; createdAt: string; url: string }[]; // url válido 1 h
  events: (WsTicketEvent & { internal: boolean })[];  // Inclui as notas internas do staff
}
```

### 6.5 Sessão da Intra (`WsSession`)

```ts
interface WsSession {
  id: string;
  intraLocationId: number;
  host: string;
  userIntraId: number;
  login: string;
  beginAt: string;
  endAt: string | null;       // null = a decorrer
  endInferred: boolean;       // true = fim estimado (a Intra não deu a hora exacta)
  durationMin: number | null;
}
```

---

## 7. Tradução dos valores (labels)

Categorias, subcategorias, impacto, causa real e eventos da linha do tempo: ver o [guia da app, secção 6](./guia-frontend-sga-app.md#6-tradução-dos-valores-labels). Diferenças e acréscimos para o staff:

### Estado do ticket (vista do staff)

| Valor | Label | Cor sugerida |
|---|---|---|
| `OPEN` | Novo | Vermelho |
| `ACKNOWLEDGED` | Assumido | Laranja |
| `IN_PROGRESS` | Em reparação | Azul |
| `WAITING_PARTS` | À espera de peças | Roxo |
| `RESOLVED` | Resolvido (à espera do cadete) | Verde claro |
| `CLOSED` | Fechado | Cinzento |
| `REJECTED` | Rejeitado | Cinzento riscado |

### Estado do posto

| Valor | Label |
|---|---|
| `OK` | A funcionar |
| `DEGRADED` | Com limitações |
| `DOWN` | Avariado |
| `MAINTENANCE` | Em manutenção |
| `RETIRED` | Desactivado |

### Posto suspeito (`suspectReason`)

| Valor | Label | Explicação a mostrar |
|---|---|---|
| `SHORT_SESSIONS` | Logins muito curtos | Pelo menos 3 sessões de menos de 3 min, de 2 ou mais cadetes, nas últimas 24 h |
| `IDLE_WHILE_BUSY` | Ninguém o usa | Sem sessões há 5 dias, com pelo menos 70% do cluster usado |

---

## 8. Endpoints

Todos relativos a `{API}/api/v1/workstations/admin`.

### 8.1 Resumo

**`GET /overview`**

```ts
{
  workstations: {
    totalWorkstations: number,
    health: Record<'OK' | 'DEGRADED' | 'DOWN' | 'MAINTENANCE', number>,
    occupied: number,
    available: number,             // Livres e a funcionar
    suspects: number,
    availabilityPercent: number | null   // % de postos OK ou DEGRADED
  },
  activeTickets: Partial<Record<'OPEN' | 'ACKNOWLEDGED' | 'IN_PROGRESS' | 'WAITING_PARTS', number>>
}
```

### 8.2 Clusters

| Método e caminho | Corpo / query | Notas |
|---|---|---|
| `GET /clusters` | — | Inclui os desactivados e as contagens |
| `POST /clusters` | `{ name, slug, hostPrefix?, location?, description?, sortOrder?, layout? }` | `slug`: minúsculas, números, hífenes |
| `PATCH /clusters/:clusterId` | Qualquer campo de `POST` + `active` | `409` se `name`, `slug` ou `hostPrefix` já existirem |
| `POST /clusters/:clusterId/import-discovered` | — | `400` se o cluster não tiver `hostPrefix`. Devolve `{ created, hosts[] }` |

### 8.3 Postos

| Método e caminho | Corpo / query | Notas |
|---|---|---|
| `GET /workstations` | `clusterId?`, `health?`, `suspect?` (`true`/`false`), `search?` (host, nome, inventário), `page`, `perPage` | Lista de `WsWorkstationAdmin` com `occupancy` e `activeTickets` |
| `POST /workstations` | `{ clusterId, host, label?, row?, seat?, posX?, posY?, assetTag?, notes? }` | `409` se o host já existir |
| `POST /workstations/bulk` | `{ clusterId, workstations: [{ host, row?, seat?, ... }] }` (máx. 300) | Ignora os hosts que já existem (`skippedHosts`) |
| `GET /workstations/:id` | — | Posto completo, com `qrUrl` |
| `PATCH /workstations/:id` | Campos de `POST` + `active` | `active: false` desactiva o posto. Mover de cluster: `clusterId` |
| `PUT /workstations/:id/maintenance` | `{ inMaintenance: boolean, note? }` | Em manutenção, a app recusa novos reportes no posto |
| `POST /workstations/:id/qr` | — | Novo QR Code; **o antigo deixa de funcionar** (confirmar antes) |
| `GET /workstations/:id/history` | `page`, `perPage` | Ficha: tickets do posto + `summary: { totalTickets, byCategory, byRootCause }` + `workstation` |
| `GET /workstations/:id/sessions` | `page`, `perPage` | Sessões da Intra no posto (`WsSession`), da mais recente para a mais antiga |
| `POST /workstations/:id/suspect/dismiss` | — | Descarta o alerta; os sinais anteriores deixam de contar |

### 8.4 Postos descobertos e Intra

**`GET /discovered-hosts`** — hosts vistos na Intra sem posto registado:

```ts
{ host: string; sessions: number; lastSeenAt: string; prefix: string | null; row: number | null; seat: number | null;
  suggestedCluster: { id: string; name: string } | null }[]
```

**`POST /locations/sync`** — força já a leitura da Intra e a avaliação dos suspeitos (normalmente é automática, a cada 2 min / 30 min). Devolve `{ active, created, ended, newSuspects }`. `503` se a Intra estiver indisponível.

### 8.5 Tickets

| Método e caminho | Corpo / query | Notas |
|---|---|---|
| `GET /tickets` | ver abaixo | Fila (`WsTicketRow[]`) |
| `GET /tickets/:id` | — | `WsTicketAdminDetail` |
| `PATCH /tickets/:id/status` | `{ status, comment?, rootCause?, resolutionNote?, rejectReason? }` | `RESOLVED` exige `rootCause` + `resolutionNote`; `REJECTED` exige `rejectReason`; transição fora de `allowedTransitions` → `400` |
| `POST /tickets/:id/assign` | `{}` (assumir) · `{ login: "jdoe" }` · `{ unassign: true }` | Só tickets activos. `OPEN` → `ACKNOWLEDGED` |
| `POST /tickets/:id/comments` | `{ comment, internal? }` | `internal: true` = só o staff vê (passagem de turno) |

Query de `GET /tickets`:

| Parâmetro | Valores | Para quê |
|---|---|---|
| `active` | `true` / `false` | Fila de trabalho (`true`) ou histórico (`false`) |
| `status` | um estado | Filtro por estado |
| `assigned` | `me` / `none` | "Os meus" / "Sem responsável" |
| `clusterId`, `workstationId`, `category`, `impact` | | Filtros |
| `sort` | `priority` (default) / `oldest` / `newest` | `priority` = `BLOCKING` primeiro, depois mais "+1", depois mais antigos |
| `page`, `perPage` | | Paginação |

---

## 9. Relatórios

Base: `{API}/api/v1/workstations/admin/reports`. Query comum: `from`, `to` (ISO 8601 **com fuso**, ex.: `2026-09-01T00:00:00+01:00`) e `clusterId`. Por defeito: **últimos 30 dias**, todos os clusters. Máximo: 366 dias. `from` posterior a `to` → `400`.

Os tickets entram no período pela **data de criação**. Os tickets rejeitados não contam nas categorias, nos postos problemáticos nem na comparação de clusters.

**Metas (SLA)**, devolvidas em `summary.sla` e `backlog.sla`: primeira resposta em **4 h**; resolução em **24 h** (`BLOCKING`) e **72 h** (`PARTIAL`). Usar sempre os valores da resposta, nunca números fixos no código.

| Endpoint | Resposta (`data`) | Visualização sugerida |
|---|---|---|
| `summary` | `tickets: { created, blocking, resolved, rejected, stillActive, recurrent, reopened, confirmations }`, `times: { mttaAvgHours, mttaMedianHours, mttrAvgHours, mttrMedianHours }`, `rates: { acknowledgedWithinSlaPercent, resolvedWithinSlaPercent, recurrencePercent, rejectionPercent }`, `sla`, `period` | Linha de cartões (KPIs) |
| `timeline` | `[{ day: 'AAAA-MM-DD', created, resolved }]` (todos os dias do período) | Gráfico de linhas ou barras |
| `categories` | `total`, `byCategory: [{ category, count, percent, subcategories: [{ subcategory, count }] }]`, `byRootCause: [{ rootCause, count, percent }]`, `matrix: { [categoria]: { [causa]: n } }` | Barras horizontais; tabela/heatmap sintoma × causa |
| `top-workstations` (`limit` 1–50, default 10) | `[{ id, host, label, health, cluster, tickets, blocking, recurrent, blockingHours, topCategory, lastTicketAt }]` | Tabela "Postos a substituir?" com link para a ficha |
| `clusters` (ignora `clusterId`) | `[{ id, name, workstations, tickets, blocking, mttrAvgHours, ticketsPerWorkstation, availabilityPercent, occupancyPercent }]` | Tabela comparativa |
| `staff` | `[{ staffId, staff: WsUserSummary, resolved, mttrAvgHours, activeAssigned }]` | Tabela |
| `backlog` (ignora `from`/`to`) | `{ total, lessThan1Day, from1To3Days, from3To7Days, moreThan7Days, unacknowledgedOverSla, overdue, waitingParts, unassigned, sla }` | Barras por antiguidade + alertas |
| `availability` | `[{ day, availabilityPercent, avgDown, avgOccupied, peakOccupied, workstations }]` (`null` nos dias sem dados) | Linha de % disponibilidade; área de ocupação |
| `occupancy-heatmap` | `[{ weekday: 1..7, hours: [{ hour: 0..23, avgOccupied, occupancyPercent }] }]` (1 = segunda; hora de Luanda) | Heatmap 7 × 24 |
| `tickets.csv` | Ficheiro CSV (`;`, UTF-8 com BOM, máx. 10 000 linhas) | Botão "Exportar para Excel" |

Notas:
- `mtta` = tempo até à primeira resposta; `mttr` = tempo até à resolução, em **horas** com 1 casa decimal. Mostrar como "2 h 30 min" ou "1,5 dias".
- `blockingHours` é aproximado (soma da duração dos tickets bloqueantes do posto).
- `availability` e `occupancy-heatmap` vêm de **fotografias horárias** guardadas a partir da entrada em produção: no início têm poucos dados. Mostrar *"Sem dados para este período"* quando os valores forem `null`.
- Exportar o CSV com o cookie de sessão:

```ts
const res = await fetch(`${API}/api/v1/workstations/admin/reports/tickets.csv?${params}`, { credentials: 'include' });
const url = URL.createObjectURL(await res.blob());
Object.assign(document.createElement('a'), { href: url, download: 'sga-tickets.csv' }).click();
URL.revokeObjectURL(url);
```

---

## 10. Tempo real (SSE)

O painel usa o mesmo stream da app: `GET {API}/api/v1/workstations/stream?clusterId=` (sem `clusterId` = todos os clusters). Exemplo de código, reconexão e regras: [guia da app, secção 8](./guia-frontend-sga-app.md#8-tempo-real-sse).

**Com o stream, nenhum ecrã do painel precisa de ser recarregado à mão.** Eventos:

| Evento | `data` | Quando chega | Só staff? |
|---|---|---|---|
| `health` | `{ workstationId, clusterId, health, activeIssues }` | Na hora: novo reporte, mudança de estado, manutenção, desactivação | Não |
| `occupancy` | `{ workstationId, clusterId, occupied, login, since }` | Até 2 min depois de alguém entrar/sair (leitura da Intra) | Não |
| `ticket` | `{ ticketId, ticketNumber, workstationId, clusterId, action, status, confirmationsCount, assigneeId }` | Na hora, em **qualquer** mudança de um ticket. `action`: `CREATED`, `STATUS_CHANGED`, `ASSIGNED`, `COMMENT`, `CONFIRMED` ("+1"), `VERIFIED`, `REOPENED`, `AUTO_CLOSED` | Os `COMMENT` de notas internas, sim |
| `suspect` | `{ workstationId, clusterId, suspect, reason }` | Quando um posto passa a suspeito, deixa de o ser ou o alerta é descartado (avaliação a cada 30 min) | Sim |
| `heartbeat` | `{ at }` | A cada 25 s | — |

O evento `ticket` é um **sinal**, sem conteúdo: o ecrã volta a pedir os dados de que precisa.

No painel:
- **Fila de tickets**: num evento `ticket`, recarregar a fila (ou só a linha `ticketId`). Em `CREATED`, destacar a nova linha e mostrar *"Novo ticket #{ticketNumber}"*. Em `ASSIGNED`, a coluna "responsável" muda sem recarregar: evita dois membros do staff a assumirem o mesmo ticket.
- **Detalhe do ticket aberto**: num evento `ticket` com o mesmo `ticketId`, voltar a pedir o detalhe (aparecem os comentários, a atribuição e o estado de um colega). Se o staff estiver a escrever, não apagar o texto do formulário.
- **Badge da Fila** e cartões do painel: em `ticket` e `health`, voltar a pedir `GET /overview`.
- **Modo TV / NOC** (11.2): stream de todos os clusters; um evento `health` com `DOWN` deve destacar o posto (animação curta) e um aviso sonoro opcional.
- **Postos suspeitos**: no evento `suspect`, mostrar/esconder o ⚠️ no mapa e actualizar a lista "Precisa de atenção".

---

## 11. Ecrãs a construir

### 11.1 Menu

Secção **Postos** com: Painel, Fila, Mapa, Postos, Relatórios, Configuração. Badge na **Fila** com o nº de tickets `OPEN` (de `overview.activeTickets.OPEN`).

### 11.2 Painel / Modo TV (`/postos`)

- Cartões: disponibilidade (%), avariados, em manutenção, ocupados/livres, **suspeitos**, tickets novos, atrasados (`backlog.overdue`), sem responsável.
- Mapa compacto de todos os clusters (secção 11.4), actualizado pelo stream.
- Lista "Precisa de atenção": tickets `BLOCKING` sem resposta, postos suspeitos, tickets à espera de peças há mais de 3 dias.
- Botão **Modo TV**: ecrã inteiro, sem menus, letras grandes, para o monitor da sala do staff. Recarregar tudo a cada 15 min, por segurança, além do stream.

### 11.3 Fila de tickets (`/postos/tickets`)

- Filtros rápidos (separadores): **Activos** (`active=true`), **Os meus** (`assigned=me`), **Sem responsável** (`assigned=none`), **À espera de peças**, **Histórico** (`active=false`).
- Filtros: cluster, categoria, impacto; ordenação (prioridade / mais antigos / mais recentes).
- Cada linha: `#number`, posto (`host` + cluster), categoria + subcategoria, impacto (🔴 Não utilizável / 🟡 Com limitação), "+N" (`confirmationsCount`), 📷 se `_count.attachments > 0`, **Repetido** se `recurrent`, estado, responsável, idade com **indicador de SLA** (ver 14.3).
- Acção rápida **Assumir** na linha.

### 11.4 Mapa (`/postos/mapa`)

- Igual ao mapa da app ([guia da app, 10.2](./guia-frontend-sga-app.md#102-mapa-do-cluster-postosclusterclusterid)), com dados do staff: juntar `GET /workstations?clusterId=…&perPage=100` para mostrar **suspeitos** (ícone ⚠️) e `activeTickets`.
- Tocar num posto abre a **ficha do posto** (11.6).

### 11.5 Detalhe do ticket (`/postos/tickets/[id]`)

- Cabeçalho: `#number`, estado, impacto, categoria, posto (link para a ficha), quem reportou (`reporter`), "+N", reincidência com link para `previousTicket` (e a causa/resolução anteriores).
- Descrição e **fotos** (galeria; os links expiram em 1 h, recarregar ao abrir).
- **Linha do tempo** completa; notas internas com fundo diferente e o rótulo *"Interna"*.
- **Acções**, só as de `allowedTransitions`:
  - **Resolver** → formulário com **causa real** (lista) e **o que foi feito** (texto), ambos obrigatórios.
  - **Rejeitar** → motivo obrigatório (ex.: *"Duplicado do #120"*, *"Não foi encontrado problema"*).
  - **À espera de peças**, **Em reparação**, **Reabrir**.
- **Responsável**: Assumir / Atribuir a… (login do staff) / Retirar.
- **Comentar**, com a opção *"Nota interna (só staff)"* activa por defeito.
- Atalho: **ver sessões do posto** (quem usou antes e depois do reporte).

### 11.6 Ficha do posto (`/postos/[workstationId]`)

- Dados: host, cluster, fila/lugar, inventário (`assetTag`), notas internas (editáveis), estado e ocupação.
- Alerta de **suspeito** com a explicação (secção 7) e o botão **Descartar alerta**.
- Botões: **Pôr em manutenção** (com nota) / **Retirar de manutenção**; **Desactivar**; **Gerar novo QR Code** (com confirmação); **Imprimir QR**.
- Separadores: **Histórico** (`/history`, com resumo por categoria e causa), **Sessões** (`/sessions`, destacar sessões de menos de 3 min) e **Editar**.

### 11.7 Postos (`/postos/lista`)

Tabela com pesquisa (`search`), filtros (cluster, estado, suspeito) e colunas: host, cluster, estado, ocupação, tickets activos, suspeito, inventário.

### 11.8 Configuração (`/postos/configuracao`)

- **Clusters**: editar nome, `hostPrefix`, zona, ordem, activo.
- **Postos descobertos**: tabela de `GET /discovered-hosts` agrupada por `suggestedCluster`; botão **Importar** por cluster; aviso para os hosts sem cluster sugerido (prefixo não configurado).
- **Adicionar posto** manualmente.
- **Sincronizar com a Intra agora** (`POST /locations/sync`).

### 11.9 Impressão dos QR Codes

- O conteúdo do QR Code é o `qrUrl` de cada posto (se for `null`, a API não tem `APP_FRONTEND_URL` configurado: avisar a equipa de backend).
- Gerar as imagens no browser (ex.: biblioteca `qrcode`), uma página A4 por cluster com uma grelha de etiquetas: QR + host (`c2r5s7`) + cluster + *"Problema nesta máquina? Lê o QR Code."*
- Usar `GET /workstations?clusterId=…&perPage=100` (e paginar se houver mais de 100).

### 11.10 Editor do mapa (opcional)

- Por defeito, a app desenha uma grelha por fila e lugar: não é obrigatório configurar nada.
- Para um desenho fiel ao edifício: arrastar cada posto sobre o desenho do cluster e gravar `posX`/`posY` em % (`PATCH /workstations/:id`).
- `layout` do cluster é livre. Convenção sugerida, a combinar com a app: `{ "backgroundUrl": "...", "aspectRatio": 1.6 }`.

### 11.11 Relatórios (`/postos/relatorios`)

- Selector de período (7 dias, 30 dias, este mês, personalizado) e de cluster.
- KPIs (`summary`), evolução diária (`timeline`), tipos de avaria e causas (`categories`), postos problemáticos (`top-workstations`), comparação de clusters (`clusters`), staff (`staff`), tickets em aberto (`backlog`), disponibilidade (`availability`), heatmap de ocupação (`occupancy-heatmap`).
- Botão **Exportar CSV**.

---

## 12. Datas, horas e fuso horário

- Todas as datas chegam em **UTC**. Mostrar **sempre em hora de Luanda**:

```ts
const formatLuanda = (iso: string) =>
  new Intl.DateTimeFormat('pt-PT', {
    timeZone: 'Africa/Luanda', dateStyle: 'short', timeStyle: 'short',
  }).format(new Date(iso));
```

- Nos relatórios, enviar `from`/`to` com o fuso de Luanda (`+01:00`):

```ts
// "2026-09-01" → início do dia; "2026-09-30" → fim do dia, em Luanda
const fromParam = `${fromDate}T00:00:00+01:00`;
const toParam = `${toDate}T23:59:59+01:00`;
```

- `timeline.day`, `availability.day` e as horas do `occupancy-heatmap` **já estão em hora de Luanda**: mostrar tal como vêm.

---

## 13. Tratamento de erros

| Status | Significado | O que mostrar |
|---|---|---|
| `400` | Pedido inválido: transição não permitida, falta a causa/resolução/motivo, período inválido, cluster sem `hostPrefix` | `message` (string ou array de strings) |
| `401` | Sessão expirada | Fluxo de refresh/login habitual |
| `403` | Não é STAFF/ADMIN | Esconder a secção |
| `404` | Posto, cluster, ticket ou utilizador não encontrado | `message` |
| `409` | Host, nome, slug ou prefixo repetido; já existe outro ticket activo igual ao reabrir | `message` |
| `503` | Intra indisponível (só em `POST /locations/sync`) | `message` + *"Tenta mais tarde."* |
| `5xx` | Erro do servidor | *"Ocorreu um erro. Tenta novamente."* |

```ts
function errorMessage(body: any): string {
  if (Array.isArray(body?.message)) return body.message.join('\n');
  return body?.message ?? 'Ocorreu um erro inesperado.';
}
```

---

## 14. Regras de interface obrigatórias

1. **Mostrar só as transições de `allowedTransitions`.** Não codificar o fluxo de estados no frontend.
2. **Resolver exige causa real e descrição**; rejeitar exige motivo. Validar no formulário e tratar o `400` da API.
3. **Indicador de SLA na fila**, calculado com os valores de `backlog.sla` (não usar números fixos):
   - sem primeira resposta e idade > `sla.acknowledge` h → *"Sem resposta"* (vermelho);
   - activo e idade > `sla.resolve[impact]` h → *"Atrasado"* (vermelho);
   - activo e idade > 75% da meta → *"Perto do limite"* (laranja).
4. **Notas internas claramente distinguidas** dos comentários visíveis ao cadete; *"Nota interna"* activo por defeito.
5. **Confirmar antes de**: gerar novo QR Code (o impresso deixa de funcionar), desactivar um posto, rejeitar um ticket.
6. **Manter a fila, o detalhe e o painel ao vivo** com os eventos `ticket`, `health` e `suspect`; após uma reconexão do stream, recarregar tudo (pode ter perdido eventos).
7. **Datas em hora de Luanda.** Relatórios com `from`/`to` em `+01:00`.
8. **Não expor dados dos cadetes fora do painel**: as sessões (`/sessions`) e quem reportou são informação interna.

---

## 15. Checklist de entrega

- [ ] Configuração: `hostPrefix` e zona de cada cluster, postos descobertos, importação por cluster, adicionar posto à mão, sincronizar com a Intra
- [ ] Impressão dos QR Codes por cluster (A4)
- [ ] Painel com KPIs e lista "Precisa de atenção"; Modo TV
- [ ] Fila: separadores, filtros, ordenação, indicador de SLA, "+N", 📷, reincidência, acção Assumir
- [ ] Detalhe do ticket: fotos, linha do tempo com notas internas, acções por `allowedTransitions`, resolver (causa + descrição), rejeitar (motivo), atribuir, comentar
- [ ] Mapa com cores, ocupação e suspeitos, actualizado pelo stream
- [ ] Fila, detalhe do ticket, badge e painel actualizados pelos eventos `ticket` e `suspect` (sem recarregar a página)
- [ ] Ficha do posto: manutenção, desactivar, novo QR, notas, histórico, sessões, descartar alerta de suspeito
- [ ] Lista de postos com pesquisa e filtros
- [ ] Relatórios: KPIs, timeline, categorias e matriz, postos problemáticos, clusters, staff, backlog, disponibilidade, heatmap, exportar CSV
- [ ] Labels (secção 7 e guia da app) e datas em hora de Luanda

**Testes sugeridos** (com a equipa de backend, em ambiente de testes):
- [ ] Configurar `hostPrefix` de um cluster → importar → os postos aparecem no mapa da app com fila e lugar
- [ ] Cadete reporta → o ticket aparece na fila sem recarregar a página (stream)
- [ ] Dois membros do staff com a fila aberta: um assume um ticket → o outro vê o responsável mudar na hora
- [ ] Nota interna num ticket → aparece no detalhe aberto noutro computador do staff, mas não na app do cadete
- [ ] Resolver sem causa real → mensagem de erro; com causa → o posto volta a verde no mapa
- [ ] Cadete responde "ainda não" → o ticket volta a Novo e o posto volta a vermelho
- [ ] Gerar novo QR Code → o QR antigo dá "QR Code inválido" na app
- [ ] Exportar o CSV → abre no Excel com os acentos correctos
- [ ] Relatórios com um período sem dados → mostram "Sem dados" em vez de erros
