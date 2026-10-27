# Guia de Integração Frontend — PlayStation 42 Luanda (Painel do Staff)

**CheckCadete · 42 Luanda**
Destinatários: equipa de frontend do **checkcadeteadmin** (painel de administração)

Este guia explica **o que o módulo faz**, **como explicá-lo ao staff** e **como consumir a API** para construir os ecrãs. A app dos cadetes tem um guia próprio: [guia-frontend-playstation-app.md](./guia-frontend-playstation-app.md). Convém ler pelo menos as secções 1 a 3 desse guia, porque descrevem o que o cadete vê.

---

## Índice

1. [O que é o módulo e o papel do staff](#1-o-que-é-o-módulo-e-o-papel-do-staff)
2. [Como explicar ao staff (linguagem simples)](#2-como-explicar-ao-staff-linguagem-simples)
3. [Configuração inicial obrigatória](#3-configuração-inicial-obrigatória)
4. [O dia-a-dia na recepção](#4-o-dia-a-dia-na-recepção)
5. [Autenticação, permissões e convenções](#5-autenticação-permissões-e-convenções)
6. [Modelos de dados](#6-modelos-de-dados)
7. [Tradução dos valores (labels)](#7-tradução-dos-valores-labels)
8. [Endpoints](#8-endpoints)
9. [Ecrãs a construir](#9-ecrãs-a-construir)
10. [Datas, horas e fuso horário](#10-datas-horas-e-fuso-horário)
11. [Tratamento de erros](#11-tratamento-de-erros)
12. [Regras de interface obrigatórias](#12-regras-de-interface-obrigatórias)
13. [Checklist de entrega](#13-checklist-de-entrega)

---

## 1. O que é o módulo e o papel do staff

O módulo aplica a **Política de Utilização da PlayStation 42 Luanda (Agosto 2025)**. Os cadetes reservam horários na app; o staff gere tudo o resto no painel.

| Artigo da política | O que o sistema faz sozinho | O que o staff faz no painel |
|---|---|---|
| Art. 3.º — Critérios de acesso | Verifica os 8 critérios em cada reserva e de novo no levantamento | Configura as órbitas; consulta os critérios de um cadete; dá excepções (ALLOW/DENY) |
| Art. 4.º-a — Seg–sex, 8h–17h | Recusa reservas fora do horário | Pode alterar o horário (ADMIN) |
| Art. 4.º-b/g — Levantamento na recepção com Passe | — | Entrega a consola confirmando o Passe |
| Art. 4.º-c — 30 min de antecedência | Recusa reservas com menos antecedência | — |
| Art. 4.º-e — Proibido em exames/eventos | Recusa reservas nesses períodos | Cria os períodos bloqueados (cancela as reservas coincidentes) |
| Art. 4.º-f — 1 h/dia, prolongável sem lista de espera | Limita 60 min/dia; só deixa prolongar se a consola estiver livre a seguir | Prolonga a sessão |
| Art. 4.º-h — Devolver em perfeitas condições | Abre um incidente se a devolução tiver danos | Regista a devolução e o estado |
| Art. 6.º — Jogos aprovados | Só mostra ao cadete os jogos activos | Gere o catálogo |
| Art. 7.º — Danos | — | Gere os incidentes e a indemnização |
| Art. 8.º — Denúncias | Guarda as denúncias (anónimas sem autor) | Analisa e fecha as denúncias |
| Art. 9.º — Medidas disciplinares | Suspensões e medidas graves bloqueiam o acesso e cancelam reservas | Regista e revoga medidas |
| Art. 10.º — Análise individual | — | Excepções por cadete |
| (outros módulos da CheckCadete) | Impede reservar e entregar a consola a quem esteja **bloqueado manualmente**, com **benefícios suspensos por pace**, **em freeze**, em **blackhole** ou com a **conta fechada** (critérios f e g) | Nada: decorre automaticamente do bloqueio manual e dos dados de pace e freeze |
| (faltas) | Reservas não levantadas após a tolerância → falta, a cada 5 min | Pode marcar a falta à mão |
| (impedimentos) | A cada 5 min, cancela as reservas de quem passou a estar impedido (bloqueio, freeze, pace, blackhole, medida disciplinar, restrição), com o motivo, para não contarem como falta | Nada |

**Todas as regras são validadas pela API.** O painel só tem de mostrar a informação, recolher as decisões do staff e apresentar os erros.

---

## 2. Como explicar ao staff (linguagem simples)

Textos sugeridos para o painel e para formação:

**O que mudou**
> Os cadetes passam a reservar a PlayStation na app CheckCadete. O sistema verifica sozinho os critérios de acesso, o horário, a antecedência e o limite diário. Na recepção, o staff só tem de entregar a consola (depois de ver o Passe de Identificação) e registar a devolução.

**Na recepção**
> Abram o ecrã "Hoje". Quando o cadete chega, encontrem a reserva dele e carreguem em "Entregar consola", confirmando que viram o Passe. O sistema volta a verificar se ele pode usar a consola. Na devolução, carreguem em "Registar devolução" e indiquem se a consola veio em bom estado. Se vier com danos, descrevam o problema: é aberto um incidente automaticamente.

**Faltas**
> Se o cadete não levantar a consola até 15 minutos depois do início, a reserva passa a "Falta" automaticamente e a consola fica livre.

**Exames e eventos**
> Antes de um exame ou evento obrigatório, criem um "período bloqueado". Ninguém consegue reservar nesse período e as reservas que já existiam são canceladas, com o motivo visível para o cadete.

**Excepções**
> "Permitir" dá acesso a um cadete que não cumpre um **critério de avaliação**: órbitas, valor do pace, número de avaliações ou prazo da milestone (por exemplo, um caso analisado individualmente). **Nunca** dispensa um impedimento: bloqueio manual, medida disciplinar, freeze, suspensão por pace, blackhole ou conta fechada. Esses só se resolvem na origem (desbloquear, revogar a medida, fim do freeze, isentar no módulo do pace). "Restringir" tira o acesso, mesmo que cumpra os critérios, e cancela as reservas futuras.

**Bloqueios de outros módulos**
> Um cadete bloqueado manualmente na CheckCadete, com os benefícios suspensos por incumprimento do pace, em freeze ou em blackhole não consegue reservar nem levantar a consola. Se já tiver uma reserva, ela é **cancelada automaticamente** (no máximo 5 minutos depois), com o motivo, e não conta como falta. Não é preciso fazer nada no módulo PlayStation: quando a situação se resolve (desbloqueio, pace cumprido, fim do freeze), o acesso volta sozinho e o cadete pode reservar de novo. Uma excepção "Permitir" **não** dispensa estes impedimentos.

**Medidas disciplinares**
> Uma "Suspensão do acesso" ou qualquer medida "Grave" impede o cadete de reservar e cancela as reservas abrangidas. Uma medida grave conta como "histórico disciplinar grave" mesmo depois de terminar, até ser revogada.

---

## 3. Configuração inicial obrigatória

Antes de abrir o módulo aos cadetes, estas três tarefas têm de ser feitas. O painel deve **orientar** o staff (ver [secção 9.1](#91-visão-geral-hoje-playstationadmin)).

### 3.1 Órbitas do Holy Graph (só ADMIN)

A política exige *"ter concluído a 2.ª Órbita do Holy Graph"* (Art. 3.º-b), mas não lista os projectos. A pedagogia tem de indicar quais são, e um ADMIN grava a lista.

- A Intra identifica os projectos por **slug**, que nem sempre é o nome visível:

| Nome | Slug |
|---|---|
| Libft | `42cursus-libft` |
| ft_printf | `42cursus-ft_printf` |
| get_next_line | `42cursus-get_next_line` |
| Born2beroot | `born2beroot` |

- Lista completa: `GET /playstation/admin/intra/cursus-projects`.
- Gravar: `PATCH /playstation/admin/settings` com `{ "requiredProjectSlugs": [...] }`.

> **Enquanto a lista estiver vazia, nenhum cadete é elegível.** É intencional: mais vale ninguém conseguir reservar do que todos passarem por engano.

### 3.2 Consola (STAFF ou ADMIN)

As reservas são feitas **por consola**. Sem nenhuma consola registada, todas as reservas são recusadas. Registar a(s) consola(s) com `POST /playstation/admin/consoles`.

### 3.3 Jogos aprovados (STAFF ou ADMIN)

Catálogo do Art. 6.º, com `POST /playstation/admin/games`. Opcional para reservar, mas recomendado.

### 3.4 Restantes valores

Já vêm com os valores da política. Só mudam se a política mudar:

| Valor | Por defeito | Artigo |
|---|---|---|
| Dias | segunda a sexta | 4.º-a |
| Horário | 08:00–17:00 (Luanda) | 4.º-a |
| Antecedência mínima | 30 min | 4.º-c |
| Máximo por dia | 60 min | 4.º-f |
| Prolongamento máximo | 60 min | 4.º-f |
| Tolerância de levantamento | 15 min | — |
| Reservas activas por cadete | 1 | — |
| Antecedência máxima | 7 dias | — |
| Ritmo máximo | 22 | 3.º-c |
| Avaliações mínimas | 4 em 30 dias ("acima de 3") | 3.º-d |
| Prazo da milestone conta como atraso grave | sim | 3.º-f |

---

## 4. O dia-a-dia na recepção

```
                        Cadete reservou na app
                                  │
                                  ▼
                     ┌────────────────────────┐
                     │  RESERVED (Reservada)   │
                     └──┬──────────┬──────────┘
      Cadete chega      │          │        Ninguém aparece
      (10 min antes até │          │        (+15 min) → automático a cada 5 min
       +15 min)         │          │        ou "Marcar falta"
                        ▼          ▼
      "Entregar consola"            ┌─────────────────────┐
      (confirmar Passe;             │  NO_SHOW (Falta)     │
       critérios re-verificados)    └─────────────────────┘
                        │
                        ▼
              ┌──────────────────────┐   "Prolongar" (se a consola
              │ CHECKED_OUT (Em curso)│◀── estiver livre a seguir)
              └──────────┬───────────┘
                         │ "Registar devolução"
                         ▼
              ┌──────────────────────┐
              │ RETURNED (Devolvida)  │── com danos → incidente aberto
              └──────────────────────┘

  Em qualquer momento antes do levantamento: "Cancelar" (com motivo) → CANCELLED
```

Regras que o painel deve conhecer:
- **Janela de levantamento:** de **10 min antes** do início até **`noShowGraceMin` (15) min depois**. Fora disso, a API recusa.
- **Consola ocupada:** se a sessão anterior ainda não foi devolvida, a entrega da seguinte é recusada. Registem primeiro a devolução.
- **Devolução em atraso:** uma sessão `CHECKED_OUT` cujo `endsAt` já passou aparece com `overdue: true`.
- **Prolongamento:** em múltiplos de 15 min, até 60 min por sessão, sem passar das 17:00, sem período bloqueado e **só se não houver reserva a seguir na mesma consola**.

---

## 5. Autenticação, permissões e convenções

- **Base URL:** `{API}/api/v1/playstation/admin`
- **Autenticação:** a mesma do resto do painel: cookie `access_token` (com o fluxo de refresh). Pedidos com `credentials: 'include'` / `withCredentials: true`.
- **Permissões:**
  - Todos os endpoints: **STAFF** ou **ADMIN**.
  - **`PATCH /settings`: apenas ADMIN** (para STAFF, desactivar o botão e mostrar *"Apenas administradores"*).
  - `403` para outros papéis → esconder a secção **PlayStation** no menu.
- **Paginação:** `page` (≥1, default 1) e `perPage` (1–100, default 30). Resposta:

```json
"pagination": { "page": 1, "perPage": 30, "total": 12, "totalPages": 1, "hasNextPage": false, "hasPreviousPage": false }
```

- **Identificação de cadetes:** pelo **login** da Intra (ex.: `jdoe`). O cadete tem de ter feito login na CheckCadete pelo menos uma vez; caso contrário, os endpoints por login devolvem `404` *"O utilizador jdoe não existe na CheckCadete (nunca fez login)."*
- **Resumo de utilizador** (`PsUserSummary`), que aparece em várias respostas:

```ts
interface PsUserSummary { id: string; intraId: number; login: string; displayName: string; imageUrl: string | null }
```

- **Valores monetários** (`estimatedCost`) chegam como **string** (`"15000"`), porque são decimais. Converter com `Number()` para mostrar (em Kz).
- **Mensagens de erro** em português, prontas a mostrar.
- **Documentação interactiva:** `{API}/api/v1/docs`, secção **PlayStation (staff)**.

---

## 6. Modelos de dados

Os modelos `PsReservation`, `PsGame`, `PsEligibility`, `PsCriterion` e `PsAvailability` estão descritos no [guia da app, secção 5](./guia-frontend-playstation-app.md#5-modelos-de-dados). Aqui ficam os que só o painel usa ou que têm campos extra.

### 6.1 Reserva no painel (`PsStaffReservation`)

```ts
interface PsStaffReservation extends PsReservation {
  user: PsUserSummary | null;  // cadete
  overdue: boolean;            // CHECKED_OUT e o fim já passou
  checkedOutById: string | null;
  returnedById: string | null;
  cancelledById: string | null;
}

// `participants` inclui o responsável e os colegas indicados na reserva.
// Todos foram validados na criação e são revalidados antes da entrega.

// GET /reservations/:id acrescenta:
interface PsStaffReservationDetail extends PsStaffReservation {
  incidents: PsIncident[];
  eligibility: PsEligibility | null; // só quando RESERVED (pronto para o levantamento)
  participantEligibilities: {
    participantId: string;
    user: PsUserSummary;
    eligibility: PsEligibility;
  }[]; // critérios de todos os jogadores, só quando RESERVED
}
```

### 6.2 Visão do dia (`PsDashboard`)

```ts
interface PsDashboard {
  now: string;
  consoles: {
    id: string;
    name: string;
    status: 'IN_USE' | 'AVAILABLE';
    currentReservation: PsStaffReservation | null;
  }[];
  overdueReturns: PsStaffReservation[];  // em curso e fora de horas
  upcomingToday: PsStaffReservation[];   // RESERVED de hoje, por hora
  awaitingNoShow: PsStaffReservation[];  // RESERVED de hoje já fora da tolerância
  openReports: number;                   // OPEN + IN_REVIEW
  openIncidents: number;                 // OPEN + IN_PROGRESS
}
```

### 6.3 Consola, período bloqueado e configuração

```ts
interface PsConsole {
  id: string; name: string; notes: string | null; active: boolean;
  createdAt: string; updatedAt: string;
}

interface PsBlackout {
  id: string; startsAt: string; endsAt: string; reason: string;
  createdById: string | null; createdAt: string;
}

interface PsSettings {
  id: 'default';
  timezone: string;            // "Africa/Luanda"
  openWeekdays: number[];      // 1 = segunda ... 7 = domingo
  openTime: string;            // "08:00"
  closeTime: string;           // "17:00"
  minAdvanceMin: number;       // 30
  maxDailyMin: number;         // 60
  slotStepMin: number;         // 15 (5, 10, 15, 20, 30 ou 60)
  maxAdvanceDays: number;      // 7
  maxUpcomingPerUser: number;  // 1
  noShowGraceMin: number;      // 15
  maxExtensionMin: number;     // 60
  campusId: number;            // 68
  cursusId: number;            // 21
  requiredProjectSlugs: string[];
  maxPace: number;             // 22
  minEvaluations: number;      // 4
  evaluationWindowDays: number;// 30
  checkMilestoneDeadline: boolean; // true
  intraCacheMinutes: number;   // 360
  updatedById: string | null;
  updatedAt: string;
}
```

### 6.4 Denúncia (`PsStaffReport`)

```ts
interface PsStaffReport {
  id: string;
  reporterId: string | null;    // null = anónima
  isAnonymous: boolean;
  reportedLogin: string | null; // login indicado pelo autor
  reportedUserId: string | null;
  reservationId: string | null;
  category: 'CONDUCT' | 'DAMAGE' | 'RULES' | 'CONTENT' | 'OTHER';
  description: string;
  status: 'OPEN' | 'IN_REVIEW' | 'RESOLVED' | 'DISMISSED';
  resolutionNote: string | null;
  handledById: string | null;
  handledAt: string | null;
  createdAt: string;
  updatedAt: string;
  reporter: PsUserSummary | null;     // null se anónima
  reportedUser: PsUserSummary | null; // null se o login não existir na CheckCadete
  handledBy: PsUserSummary | null;
}
```

### 6.5 Medida disciplinar (`PsSanction`)

```ts
interface PsSanction {
  id: string;
  userId: string;
  type: 'ACCESS_SUSPENSION' | 'WARNING' | 'COMPENSATION' | 'OTHER';
  severity: 'MINOR' | 'SERIOUS';
  reason: string;
  articleViolated: string | null;  // "Art. 4.º-a"
  startsAt: string;
  endsAt: string | null;           // null = sem data de fim
  approvedByCommission: boolean;   // Comissão de Gestão (Art. 9.º)
  reportId: string | null;
  incidentId: string | null;
  issuedById: string;
  revokedAt: string | null;
  revokedById: string | null;
  revokeReason: string | null;
  createdAt: string;
  updatedAt: string;
  // Em GET /sanctions:
  user?: PsUserSummary | null;
  issuedBy?: PsUserSummary | null;
  inForce?: boolean;               // em vigor neste momento
}
```

**Efeito no acesso:**

| Medida | Impede reservar? | Cancela reservas? |
|---|---|---|
| `ACCESS_SUSPENSION` (qualquer gravidade) | Sim, **enquanto estiver em vigor** (critério h) | As que coincidem com o período |
| Qualquer tipo com `severity: SERIOUS` | Sim, **até ser revogada**, mesmo depois de terminar (critério e: histórico grave) | Todas as futuras |
| `WARNING`, `COMPENSATION`, `OTHER` com `MINOR` | Não | Não |

### 6.6 Incidente (`PsIncident`)

```ts
interface PsIncident {
  id: string;
  reservationId: string | null;
  consoleId: string | null;
  responsibleUserId: string | null;
  type: 'DAMAGE' | 'LOSS' | 'MISUSE' | 'TECHNICAL';
  description: string;
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';
  estimatedCost: string | null;    // decimal em string, em Kz
  compensationStatus: 'NOT_APPLICABLE' | 'PENDING' | 'PAID' | 'WAIVED';
  reportedById: string;
  resolvedAt: string | null;
  resolutionNote: string | null;
  createdAt: string;
  updatedAt: string;
  // Em GET /incidents:
  console?: { id: string; name: string } | null;
  responsible?: PsUserSummary | null;
  reportedBy?: PsUserSummary | null;
}
```

### 6.7 Excepção (`PsOverride`) e auditoria (`PsAuditLog`)

```ts
interface PsOverride {
  userId: string;
  mode: 'ALLOW' | 'DENY';
  reason: string;
  expiresAt: string | null;  // null = até ser removida
  createdById: string;
  createdAt: string;
  updatedAt: string;
}

interface PsAuditLog {
  id: string;
  actorId: string | null;    // null = sistema (automático)
  action: string;            // ver labels
  entityType: string;        // "PsReservation", "PsSanction", ...
  entityId: string | null;
  data: Record<string, unknown> | null;
  createdAt: string;
  actor: PsUserSummary | null;
}
```

### 6.8 Resultado de acções que cancelam reservas

Desactivar uma consola, criar um período bloqueado, registar uma suspensão e definir uma excepção DENY devolvem **`cancelledReservations: number`**. Mostrar sempre: *"{n} reserva(s) cancelada(s)."*

---

## 7. Tradução dos valores (labels)

Usar também os labels do [guia da app, secção 6](./guia-frontend-playstation-app.md#6-tradução-dos-valores-labels) (estados de reserva, categorias e estados de denúncias, tipos e gravidade de medidas).

```ts
export const CONSOLE_STATUS_LABEL = { IN_USE: 'Em uso', AVAILABLE: 'Disponível' };

export const RETURN_CONDITION_LABEL = { GOOD: 'Em bom estado', DAMAGED: 'Com danos' };

export const INCIDENT_TYPE_LABEL = {
  DAMAGE: 'Dano', LOSS: 'Extravio', MISUSE: 'Mau uso', TECHNICAL: 'Problema técnico',
};

export const INCIDENT_STATUS_LABEL = { OPEN: 'Aberto', IN_PROGRESS: 'Em tratamento', RESOLVED: 'Resolvido' };

export const COMPENSATION_STATUS_LABEL = {
  NOT_APPLICABLE: 'Não aplicável', PENDING: 'Por pagar', PAID: 'Paga', WAIVED: 'Dispensada',
};

export const OVERRIDE_MODE_LABEL = { ALLOW: 'Acesso permitido', DENY: 'Acesso restringido' };

export const AUDIT_ACTION_LABEL = {
  RESERVATION_CREATED: 'Reserva criada',
  RESERVATION_CANCELLED: 'Reserva cancelada',
  RESERVATION_CHECKED_OUT: 'Consola entregue',
  RESERVATION_RETURNED: 'Consola devolvida',
  RESERVATION_EXTENDED: 'Sessão prolongada',
  RESERVATION_NO_SHOW: 'Falta',
  CONSOLE_CREATED: 'Consola adicionada',
  CONSOLE_UPDATED: 'Consola alterada',
  GAME_CREATED: 'Jogo aprovado',
  GAME_UPDATED: 'Jogo alterado',
  BLACKOUT_CREATED: 'Período bloqueado',
  BLACKOUT_DELETED: 'Bloqueio removido',
  REPORT_CREATED: 'Denúncia recebida',
  REPORT_UPDATED: 'Denúncia actualizada',
  SANCTION_CREATED: 'Medida registada',
  SANCTION_REVOKED: 'Medida revogada',
  OVERRIDE_SET: 'Excepção definida',
  OVERRIDE_REMOVED: 'Excepção removida',
  INCIDENT_CREATED: 'Incidente registado',
  INCIDENT_UPDATED: 'Incidente actualizado',
  SETTINGS_UPDATED: 'Configuração alterada',
};
// actorId === null → mostrar "Sistema"
```

---

## 8. Endpoints

Todos com o prefixo `{API}/api/v1/playstation/admin`. Os pedidos `POST` que criam um recurso devolvem `201`; os de acção (check-out, return, …) devolvem `200`.

### 8.1 Recepção

#### `GET /dashboard` — visão do dia
`200`: `{ success: true, data: PsDashboard }`

#### `GET /reservations` — listar
Query: `date` (`AAAA-MM-DD`, dia em Luanda), `status`, `login`, `page`, `perPage`.
Com `date`: ordem por hora (ascendente). Sem `date`: mais recentes primeiro.
`200`: `{ success, data: PsStaffReservation[], pagination }`

#### `GET /reservations/:reservationId` — detalhe
`200`: `{ success, data: PsStaffReservationDetail }`. Erro `404`.

#### `POST /reservations/:reservationId/check-out` — entregar a consola
Body: `{ "identityVerified": true }` (**tem de ser `true`**: o staff confirma que viu o Passe de todos os participantes).
`200`: `{ success, message: "Consola entregue ao cadete.", data: PsStaffReservation-like }`

Erros:

| Status | Mensagem / formato |
|---|---|
| `400` | *"É obrigatório verificar o Passe de Identificação de Cadete antes do levantamento."* |
| `409` | *"O levantamento só é possível a partir de 10 minutos antes do início."* |
| `409` | *"O tempo de tolerância para o levantamento já passou."* |
| `409` | *"A consola ainda não foi devolvida pela sessão anterior. Registe primeiro a devolução."* |
| `409` | `{ "message": "O cadete já não cumpre os critérios de acesso. A consola não pode ser entregue.", "criteria": PsCriterion[] }` |
| `409` | *"Não é possível esta acção numa reserva {estado}."* |

#### `POST /reservations/:reservationId/return` — registar a devolução
Body:
```json
{ "condition": "DAMAGED", "notes": "Comando 2 com o botão X preso.", "incidentType": "DAMAGE", "estimatedCost": 15000 }
```
- `condition`: `GOOD` | `DAMAGED` (obrigatório).
- `notes`: **obrigatório se `DAMAGED`** (máx. 1000).
- `incidentType`: opcional (default `DAMAGE`), só quando `DAMAGED`.
- `estimatedCost`: opcional, em Kz. Se indicado, a indemnização fica `PENDING`.

`200`:
```json
{ "success": true, "message": "Devolução registada com danos; foi aberto um incidente.", "data": {...}, "incident": PsIncident | null }
```

#### `POST /reservations/:reservationId/extend` — prolongar
Body: `{ "minutes": 15 }` (múltiplo de `slotStepMin`).
`200`: `{ success, message: "Sessão prolongada 15 minutos.", data }`
Erros `409`: há reserva a seguir; ultrapassa o máximo de prolongamento; passa das 17:00; período bloqueado; a sessão não está em curso.

#### `POST /reservations/:reservationId/cancel` — cancelar
Body (opcional): `{ "reason": "Consola avariada." }` (o cadete vê o motivo).
`200`: `{ success, message: "Reserva cancelada.", data }`. Erro `409` se não estiver `RESERVED`.

#### `POST /reservations/:reservationId/no-show` — marcar falta
`200`: `{ success, message: "Falta registada.", data }`
Erro `409`: *"Só é possível marcar falta 15 minutos depois do início da reserva."*
(O sistema também o faz sozinho a cada 5 minutos.)

### 8.2 Cadetes

#### `GET /students/:login/eligibility` — critérios de um cadete
Query opcional: `refresh=true` (volta a consultar a Intra; no máximo 1×/5 min por cadete).
`200`: `{ success, data: { user: PsUserSummary, ...PsEligibility } }`. Erro `404` (cadete nunca fez login).

#### `GET /students/:login/override` — excepção actual
`200`: `{ success, data: PsOverride | null }`

#### `PUT /students/:login/override` — definir excepção
Body:
```json
{ "mode": "DENY", "reason": "Avaliação da equipa pedagógica: atraso significativo nos projectos.", "expiresAt": "2026-12-31T23:59:00+01:00" }
```
- `ALLOW`: elegível apesar dos **critérios de avaliação** (órbitas, valor do pace, avaliações, prazo da milestone, dados em falta, Intra indisponível). **Não** dispensa impedimentos (`blockedBy`): bloqueio manual, medidas disciplinares (em vigor ou graves), freeze, suspensão por pace, blackhole, conta fechada.
- `DENY`: não elegível. **Cancela as reservas futuras.**
- `expiresAt` opcional (futuro, com fuso); sem data = até ser removida.

`200`: `{ success, message: "Excepção registada.", data: PsOverride & { cancelledReservations: number } }`

#### `DELETE /students/:login/override` — remover excepção
`200`: `{ success, message: "Excepção removida." }`. Erro `404` se não existir.

#### `GET /students/:login/intra-projects` — projectos de um cadete na Intra
`200`: `{ success, data: { slug, name, status, validated }[] }` (só do cursus configurado). Erro `503` se a Intra estiver indisponível.

#### `GET /intra/cursus-projects` — catálogo de projectos do cursus
`200`: `{ success, data: { slug, name }[] }` (cerca de 500 projectos; ordenados por nome). Pode demorar alguns segundos. Erro `503` se a Intra estiver indisponível.

### 8.3 Consolas, jogos e períodos bloqueados

| Método e caminho | Body | Resposta | Erros |
|---|---|---|---|
| `GET /consoles` | — | `{ success, data: PsConsole[] }` | |
| `POST /consoles` | `{ name, notes? }` | `201 { success, data: PsConsole }` | `409` nome repetido |
| `PATCH /consoles/:id` | `{ name?, notes?, active? }` | `{ success, data: PsConsole & { cancelledReservations } }` | `404`, `409` |
| `GET /games` | — | `{ success, data: PsGame[] }` (inclui inactivos) | |
| `POST /games` | `{ title, category?, pegiRating? (3–18), maxPlayers? (1–16), description? }` | `201 { success, data: PsGame }` | `409` título repetido |
| `PATCH /games/:id` | campos acima + `active?` | `{ success, data: PsGame }` | `404`, `409` |
| `GET /blackouts` | — | `{ success, data: PsBlackout[] }` (actuais e futuros) | |
| `POST /blackouts` | `{ startsAt, endsAt, reason }` (com fuso) | `201 { success, data: PsBlackout & { cancelledReservations } }` | `400` início ≥ fim |
| `DELETE /blackouts/:id` | — | `204` | `404` |

- Desactivar uma consola (`active: false`) **cancela as reservas futuras** dessa consola.
- Retirar um jogo (`active: false`) só o esconde do catálogo; as reservas existentes mantêm-se.
- Remover um período bloqueado **não repõe** as reservas que tinham sido canceladas.

### 8.4 Denúncias, medidas e incidentes

#### Denúncias

| Método e caminho | Body / query | Resposta | Erros |
|---|---|---|---|
| `GET /reports` | `status?`, `page`, `perPage` | paginado `PsStaffReport[]` (recentes primeiro) | |
| `PATCH /reports/:id` | `{ status, resolutionNote? }` | `{ success, message, data }` | `400` se `RESOLVED`/`DISMISSED` sem conclusão; `404` |

#### Medidas disciplinares

| Método e caminho | Body / query | Resposta | Erros |
|---|---|---|---|
| `GET /sanctions` | `login?`, `inForce?` (`true`/`false`), `page`, `perPage` | paginado `PsSanction[]` com `user`, `issuedBy`, `inForce` | |
| `POST /sanctions` | ver abaixo | `201 { success, message, data: PsSanction & { user, cancelledReservations } }` | `400`, `404` (login) |
| `POST /sanctions/:id/revoke` | `{ reason }` | `{ success, message, data }` | `400` já revogada; `404` |

Body de `POST /sanctions`:
```json
{
  "login": "jdoe",
  "type": "ACCESS_SUSPENSION",
  "severity": "MINOR",
  "reason": "Utilização fora do horário.",
  "articleViolated": "Art. 4.º-a",
  "startsAt": "2026-10-12T00:00:00+01:00",
  "endsAt": "2026-11-12T00:00:00+01:00",
  "approvedByCommission": true,
  "reportId": "cm...",
  "incidentId": "cm..."
}
```
Obrigatórios: `login`, `type`, `reason`. `startsAt` por defeito é agora; `endsAt` vazio = sem data de fim.

#### Incidentes

| Método e caminho | Body / query | Resposta | Erros |
|---|---|---|---|
| `GET /incidents` | `status?`, `page`, `perPage` | paginado `PsIncident[]` com `console`, `responsible`, `reportedBy` | |
| `POST /incidents` | `{ type, description, reservationId?, consoleId?, responsibleLogin?, estimatedCost?, compensationStatus? }` | `201 { success, message, data }` | `400`, `404` |
| `PATCH /incidents/:id` | `{ status?, description?, estimatedCost?, compensationStatus?, resolutionNote? }` | `{ success, message, data }` | `400` se `RESOLVED` sem `resolutionNote`; `404` |

Com `reservationId`, a consola e o responsável vêm da reserva quando não são indicados.

### 8.5 Configuração e auditoria

| Método e caminho | Quem | Body / query | Resposta |
|---|---|---|---|
| `GET /settings` | STAFF, ADMIN | — | `{ success, data: PsSettings }` |
| `PATCH /settings` | **ADMIN** | qualquer subconjunto de `PsSettings` (excepto `id`, `updatedById`, `updatedAt`) | `{ success, data: PsSettings }` |
| `GET /audit` | STAFF, ADMIN | `entityType?`, `entityId?`, `page`, `perPage` | paginado `PsAuditLog[]` |

Validações de `PATCH /settings` (erro `400`): `openTime` < `closeTime`; `maxDailyMin` e `maxExtensionMin` múltiplos de `slotStepMin`; horário de abertura múltiplo de `slotStepMin`; fuso horário válido; `slotStepMin` ∈ {5, 10, 15, 20, 30, 60}.

---

## 9. Ecrãs a construir

Secção nova no menu: **PlayStation**, com os sub-itens **Hoje**, **Reservas**, **Cadetes**, **Denúncias**, **Medidas**, **Incidentes**, **Catálogo**, **Configuração** e **Histórico**.

### 9.1 Visão geral "Hoje" (`/playstation/admin`)

Dados: `GET /dashboard` (actualizar a cada 60 s e após cada acção).

1. **Alerta de configuração** (se aplicável, a partir de `GET /settings` e `GET /consoles`):
   - `requiredProjectSlugs` vazio → *"Configure as órbitas do Holy Graph: sem isso nenhum cadete pode reservar."* (link para Configuração).
   - Nenhuma consola activa → *"Registe a consola."*
2. **Cartões das consolas:** nome, estado (Em uso / Disponível). Se em uso: cadete (foto, login), jogo, fim previsto, contador, botões **Registar devolução** e **Prolongar**.
3. **Devoluções em atraso** (`overdueReturns`, vermelho): cadete, há quanto tempo passou do fim, **Registar devolução**.
4. **Reservas de hoje** (`upcomingToday`): hora, cadete, jogo, consola, botões **Entregar consola** (activo apenas na janela de 10 min antes a +15 min), **Cancelar**.
5. **Faltas por confirmar** (`awaitingNoShow`): botão **Marcar falta** (o sistema também marca sozinho).
6. **Contadores**: denúncias abertas (`openReports`) e incidentes abertos (`openIncidents`), com link.

### 9.2 Modal "Entregar consola"

1. Ao abrir: `GET /reservations/:id` para mostrar o cadete (foto grande para comparar com o Passe) e `eligibility`.
2. Se `eligibility.eligible === false`: mostrar os critérios em falta e **não permitir** entregar.
3. Checkbox obrigatória: **"Confirmo que vi o Passe de Identificação de Cadete deste cadete."**
4. Botão **Entregar** → `POST /check-out` com `{ identityVerified: true }`.
5. `409` com `criteria`: mostrar os critérios (podem ter mudado desde que o modal abriu).

### 9.3 Modal "Registar devolução"

- Opções **Em bom estado** / **Com danos**.
- Se **Com danos**: tipo de incidente, descrição (obrigatória) e custo estimado (opcional, Kz).
- Se `overdue`: aviso *"Devolução em atraso de {n} min."* (o atraso fica registado na auditoria).
- Após sucesso com `incident` → *"Foi aberto um incidente."* com link.

### 9.4 Modal "Prolongar"

- Selector de minutos (múltiplos de `slotStepMin`, até `maxExtensionMin - extendedMin`).
- Texto: *"Só é possível se não houver reserva a seguir nesta consola (Art. 4.º-f)."*
- Em `409`: mostrar a mensagem (ex.: há reserva a seguir).

### 9.5 Reservas (`/playstation/admin/reservations`)

- Filtros: dia (date picker, default hoje), estado, login.
- Tabela: hora (início–fim), cadete, consola, jogo, estado (badge), indicadores (atraso, prolongada, devolvida com danos), acções conforme o estado:

| Estado | Acções |
|---|---|
| `RESERVED` | Entregar consola · Cancelar · Marcar falta |
| `CHECKED_OUT` | Registar devolução · Prolongar |
| outros | Ver detalhe |

- Detalhe: todos os campos, quem entregou, quem recebeu, motivo de cancelamento, incidentes, ligação ao histórico (`GET /audit?entityType=PsReservation&entityId=…`).

### 9.6 Cadetes (`/playstation/admin/students`)

Pesquisa por **login**. Para o cadete encontrado:

1. **Critérios de acesso** (`GET /students/:login/eligibility`): os 8 critérios com ✔/✘ e `detail`, `intraDataAt`, botão **Actualizar dados da Intra** (`refresh=true`).
2. **Excepção** (`GET /students/:login/override`):
   - Sem excepção: botões **Permitir acesso** e **Restringir acesso** (modal com motivo obrigatório e data de fim opcional).
   - Se a elegibilidade tiver `blockedBy`, mostrar em destaque *"Impedimento: {blockedBy}"* e, no modal **Permitir acesso**, avisar: *"Esta excepção não levanta o impedimento acima."*
   - Com excepção: modo, motivo, validade, botão **Remover excepção**.
3. **Medidas disciplinares** (`GET /sanctions?login=…`) e botão **Registar medida**.
4. **Reservas** (`GET /reservations?login=…`).
5. **Projectos na Intra** (`GET /students/:login/intra-projects`), útil para perceber porque falha a órbita.

### 9.7 Denúncias (`/playstation/admin/reports`)

- Filtro por estado (default: Recebida + Em análise).
- Tabela: data, categoria, autor (**"Anónima"** quando `isAnonymous`), denunciado (`reportedUser?.login ?? reportedLogin`), estado.
- Detalhe: descrição completa, reserva relacionada, histórico de tratamento.
- Acções: **Em análise**, **Resolver**, **Arquivar** (as duas últimas exigem a conclusão), e **Registar medida** (abre o formulário de medida com `reportId` e o login preenchidos).

### 9.8 Medidas disciplinares (`/playstation/admin/sanctions`)

- Filtros: login, só em vigor.
- Tabela: cadete, tipo, gravidade, motivo, artigo, período, aprovada pela Comissão, estado (**Em vigor** / Terminada / **Revogada**), emitida por.
- **Registar medida** (formulário):
  - Login (com pesquisa), tipo, gravidade, motivo, artigo, início, fim (vazio = sem fim), aprovada pela Comissão de Gestão, denúncia/incidente de origem.
  - Aviso dinâmico: se tipo `ACCESS_SUSPENSION` ou gravidade `SERIOUS`: *"Esta medida impede o cadete de reservar e cancela as reservas abrangidas."*
  - Aviso extra para `SERIOUS`: *"Uma medida grave conta como histórico disciplinar grave mesmo depois de terminar, até ser revogada."*
- **Revogar** (motivo obrigatório).

### 9.9 Incidentes (`/playstation/admin/incidents`)

- Filtro por estado.
- Tabela: data, tipo, consola, responsável, custo estimado (Kz), indemnização, estado.
- **Registar incidente**: tipo, descrição, reserva (opcional), consola, responsável (login), custo, estado da indemnização.
- **Actualizar**: estado, custo, indemnização, conclusão (obrigatória para Resolvido).
- Atalho **Registar medida** a partir do incidente (preenche `incidentId` e o responsável).

### 9.10 Catálogo (`/playstation/admin/catalog`)

Três separadores:
- **Consolas**: lista, adicionar, editar, activar/desactivar (confirmação ao desactivar: *"As reservas futuras desta consola serão canceladas."*).
- **Jogos**: lista (com inactivos), aprovar novo, editar, retirar do catálogo.
- **Períodos bloqueados**: lista dos actuais e futuros; **Bloquear período** (início, fim, motivo; confirmação: *"As reservas neste período serão canceladas e os cadetes verão o motivo."*); remover.

### 9.11 Configuração (`/playstation/admin/settings`)

- Formulário com todos os campos de `PsSettings`, agrupados:
  - **Horário**: dias, abertura, fecho, fuso.
  - **Reservas**: antecedência mínima e máxima, granularidade, máximo por dia, reservas activas por cadete, tolerância, prolongamento máximo.
  - **Critérios de acesso**: ritmo máximo, avaliações mínimas e janela, prazo da milestone, minutos de cache da Intra.
  - **Órbitas do Holy Graph**: multi-select com pesquisa sobre `GET /intra/cursus-projects` (mostrar nome e slug).
- Mostrar ao lado de cada campo o artigo da política.
- **Só ADMIN pode guardar.** Para STAFF, modo só de leitura.
- Mostrar `updatedAt` (e quem alterou, via Histórico).

### 9.12 Histórico (`/playstation/admin/audit`)

Tabela paginada: data/hora, quem (`actor` ou "Sistema"), acção (label), entidade, detalhes (`data` formatado). Filtros por tipo de entidade.

---

## 10. Datas, horas e fuso horário

- Todas as datas chegam em **UTC**. Mostrar **sempre em hora de Luanda**:

```ts
const formatLuanda = (iso: string) =>
  new Intl.DateTimeFormat('pt-PT', {
    timeZone: 'Africa/Luanda', dateStyle: 'short', timeStyle: 'short',
  }).format(new Date(iso));
```

- Ao **enviar** datas (`startsAt`, `endsAt`, `expiresAt` de períodos, medidas e excepções), incluir sempre o fuso `+01:00`; a API recusa datas sem fuso.

```ts
const toApi = (date: string, time: string) => `${date}T${time}:00+01:00`; // "2026-10-15T08:00:00+01:00"
```

- `date` em `GET /reservations` e no ecrã "Hoje" é o **dia em Luanda**:

```ts
const todayLuanda = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Luanda' }).format(new Date());
```

- "Fim do dia 5" = `2026-11-06T00:00:00+01:00`.

---

## 11. Tratamento de erros

| Status | Significado | O que mostrar |
|---|---|---|
| `400` | Validação | `message` (string ou array); em formulários, junto aos campos |
| `401` | Sessão expirada | Fluxo de refresh/login |
| `403` | Sem permissão (ex.: STAFF a alterar a configuração) | *"Não tem permissão para esta acção."* |
| `404` | Não encontrado (incluindo cadete que nunca fez login) | `message` |
| `409` | Conflito de estado (janela de levantamento, consola ocupada, critérios, prolongamento, nomes repetidos, reserva alterada entretanto) | `message`; se trouxer `criteria`, mostrar a lista |
| `503` | Intra indisponível (projectos) | *"A Intra não está disponível. Tente mais tarde."* |
| `5xx` | Erro do servidor | *"Ocorreu um erro. Tente novamente; se persistir, contacte a equipa técnica."* |

```ts
function errorMessage(body: any): string {
  if (Array.isArray(body?.message)) return body.message.join('\n');
  return body?.message ?? 'Ocorreu um erro inesperado.';
}
```

> Se aparecer *"A reserva foi alterada entretanto; actualize e tente de novo"*, outra pessoa (ou o sistema) mudou a reserva ao mesmo tempo: recarregar e tentar de novo.

---

## 12. Regras de interface obrigatórias

1. **Entregar a consola exige a checkbox do Passe** e não pode ser possível quando `eligibility.eligible === false`.
2. **Devolução com danos exige descrição.**
3. **Confirmar antes de acções que cancelam reservas** (desactivar consola, bloquear período, suspensão/medida grave, excepção DENY) e mostrar depois `cancelledReservations`.
4. **Fechar denúncias e resolver incidentes exige conclusão.**
5. **Motivo obrigatório** em excepções e revogações.
6. **Configuração: só ADMIN guarda**; STAFF vê em modo leitura.
7. **Alertar quando a configuração inicial não está feita** (órbitas vazias, sem consola).
8. **Mostrar sempre horas em Luanda** e enviar datas com `+01:00`.
9. **Desactivar botões durante os pedidos** (evita entregas/devoluções duplicadas).
10. **Mostrar "Anónima"** nas denúncias anónimas; nunca tentar identificar o autor.

---

## 13. Checklist de entrega

**Operação**
- [ ] "Hoje": consolas, devoluções em atraso, reservas de hoje, faltas por confirmar, contadores, alerta de configuração
- [ ] Entregar consola (Passe obrigatório, critérios visíveis, janela de levantamento)
- [ ] Registar devolução (bom estado / danos → incidente)
- [ ] Prolongar (com tratamento do `409`)
- [ ] Cancelar com motivo; marcar falta
- [ ] Reservas: filtros por dia, estado e login; detalhe com histórico

**Gestão**
- [ ] Cadetes: critérios, actualizar Intra, excepções ALLOW/DENY, medidas, reservas, projectos da Intra
- [ ] Denúncias: filtros, anónimas, mudança de estado com conclusão, criar medida a partir da denúncia
- [ ] Medidas: registar (avisos de efeito), revogar, filtros
- [ ] Incidentes: registar, actualizar, resolver com conclusão, custos em Kz
- [ ] Catálogo: consolas, jogos, períodos bloqueados (com confirmações)
- [ ] Configuração: grupos, órbitas com pesquisa no catálogo da Intra, só ADMIN guarda
- [ ] Histórico com labels e "Sistema"

**Testes sugeridos** (com a equipa de backend, em ambiente de testes):
- [ ] Configurar órbitas, consola e jogo; um cadete reserva na app; aparece em "Hoje"
- [ ] Entregar fora da janela → erro; dentro → sucesso; devolver com danos → incidente
- [ ] Bloquear um período com uma reserva lá dentro → reserva cancelada; cadete vê o motivo
- [ ] Suspender um cadete → reservas canceladas; não consegue reservar; revogar → volta a conseguir
- [ ] STAFF tenta guardar a configuração → recusado
