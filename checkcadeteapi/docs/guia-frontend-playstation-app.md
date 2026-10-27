# Guia de Integração Frontend — PlayStation 42 Luanda (App dos Cadetes)

**CheckCadete · 42 Luanda**
Destinatários: equipa de frontend do **checkcadeteapp** (aplicação dos cadetes)

Este guia explica **o que o módulo faz**, **como explicá-lo aos cadetes** e **como consumir a API** para construir os ecrãs. O painel do staff tem um guia próprio: [guia-frontend-playstation-admin.md](./guia-frontend-playstation-admin.md).

---

## Índice

1. [O que é o módulo PlayStation](#1-o-que-é-o-módulo-playstation)
2. [Como explicar ao cadete (linguagem simples)](#2-como-explicar-ao-cadete-linguagem-simples)
3. [Percurso do cadete, do início ao fim](#3-percurso-do-cadete-do-início-ao-fim)
4. [Autenticação e convenções](#4-autenticação-e-convenções)
5. [Modelos de dados](#5-modelos-de-dados)
6. [Tradução dos valores (labels)](#6-tradução-dos-valores-labels)
7. [Endpoints](#7-endpoints)
8. [Ecrãs a construir](#8-ecrãs-a-construir)
9. [Datas, horas e fuso horário](#9-datas-horas-e-fuso-horário)
10. [Tratamento de erros](#10-tratamento-de-erros)
11. [Regras de interface obrigatórias](#11-regras-de-interface-obrigatórias)
12. [Checklist de entrega](#12-checklist-de-entrega)

---

## 1. O que é o módulo PlayStation

A 42 Luanda disponibiliza uma PlayStation aos cadetes. A sua utilização segue a **Política de Utilização da PlayStation (Agosto 2025)**. Este módulo transforma essa política em regras automáticas:

| Na política | Na aplicação |
|---|---|
| Só cadetes que cumprem os critérios de acesso (Art. 3.º) | Ecrã **"Posso usar?"** com cada critério e o motivo quando falha |
| Requisição prévia através de formulário online (Art. 5.º) | Ecrã **Reservar**: o cadete escolhe dia, hora e duração |
| Mínimo 30 minutos de antecedência (Art. 4.º-c) | A API recusa horários com menos de 30 min |
| Segunda a sexta, 8h às 17h (Art. 4.º-a) | Só mostra e aceita horários nesse período (hora de Luanda) |
| Máximo 1 hora por dia (Art. 4.º-f) | A API recusa se ultrapassar 60 min no dia |
| Levantamento na recepção com o Passe (Art. 4.º-g) | A reserva mostra a instrução; o staff confirma no painel |
| Proibido durante exames e eventos obrigatórios (Art. 4.º-e) | Esses períodos aparecem bloqueados no calendário |
| Jogos previamente aprovados (Art. 6.º) | Catálogo de jogos, opcional na reserva |
| Denúncias por escrito (Art. 8.º) | Ecrã **Denunciar**, com opção anónima |
| Medidas disciplinares (Art. 9.º) | Ecrã **As minhas medidas** |

**Todas as regras são validadas pela API.** O frontend mostra as regras e os erros, mas não precisa de as reimplementar.

---

## 2. Como explicar ao cadete (linguagem simples)

Textos sugeridos para a app (podem ser usados tal e qual):

**Introdução do ecrã PlayStation**
> A PlayStation da 42 Luanda é um espaço de lazer para quem está em dia com o percurso. Para a usar, tens de cumprir os critérios de acesso e reservar um horário com pelo menos 30 minutos de antecedência. No dia, levanta a consola na recepção com o teu Passe de Identificação de Cadete.

**Critérios de acesso**
> Verificamos automaticamente se cumpres os critérios da política: ser cadete da 42 Luanda, ter concluído a 2.ª órbita do Holy Graph, ter ritmo igual ou inferior a 22, ter feito avaliações suficientes no último mês, não ter histórico disciplinar grave, estar em situação académica regular, ter bom comportamento e não ter sanções em vigor. Se algum critério falhar, mostramos-te o motivo.
>
> Também não podes usar a PlayStation enquanto estiveres **em freeze**, com os **benefícios suspensos por incumprimento do pace**, em **blackhole** ou com a conta bloqueada pelo staff.

**Regras de reserva**
> Podes reservar de segunda a sexta, entre as 8h e as 17h, até 60 minutos por dia, com pelo menos 30 minutos de antecedência. Só podes ter uma reserva activa de cada vez. Se não levantares a consola até 15 minutos depois do início, a reserva é marcada como falta e a consola fica livre para outros.

**Cancelamento**
> Podes cancelar a tua reserva até à hora de início. Depois disso, fala com a recepção.

**Denúncias**
> Se presenciares uma situação contrária às regras (danos, conduta, conteúdos impróprios…), podes denunciá-la. Se escolheres "anónima", o teu nome não fica guardado em lado nenhum, mas também não poderás acompanhar o estado da denúncia.

> Os valores (horário, 30 min, 60 min, pace 22, nº de avaliações) **podem ser alterados pelo staff**. Nos textos, usem os valores devolvidos por `GET /playstation/rules` em vez de os escrever fixos.

---

## 3. Percurso do cadete, do início ao fim

```
 ┌───────────────┐   não   ┌──────────────────────────────┐
 │ Posso usar?   │────────▶│ Ver critérios em falta e      │
 │ (elegibilidade)│         │ o que fazer                   │
 └──────┬────────┘         └──────────────────────────────┘
        │ sim
        ▼
 ┌───────────────┐      ┌──────────────┐      ┌────────────────────────┐
 │ Escolher dia  │─────▶│ Escolher hora │─────▶│ Confirmar reserva       │
 │ (calendário)  │      │ e duração     │      │ (jogo opcional)         │
 └───────────────┘      └──────────────┘      └───────────┬────────────┘
                                                          ▼
                                          Estado: RESERVED ("Reservada")
                                                          │
                ┌─────────────────────────────┬───────────┴───────────────┐
                ▼                             ▼                           ▼
     Cadete cancela antes             Levanta na recepção          Não aparece até
     do início → CANCELLED            (staff) → CHECKED_OUT        +15 min → NO_SHOW
                                              │
                                              ▼
                                   Devolve na recepção (staff)
                                          → RETURNED
```

Estados de uma reserva:

| Estado | O que significa para o cadete |
|---|---|
| `RESERVED` | Reserva confirmada. Falta levantar a consola na recepção. |
| `CHECKED_OUT` | Consola levantada; a sessão está a decorrer. |
| `RETURNED` | Consola devolvida; sessão terminada. |
| `CANCELLED` | Cancelada (pelo cadete ou pelo staff, com motivo). |
| `NO_SHOW` | Não levantada a tempo (falta). |

---

## 4. Autenticação e convenções

- **Base URL:** `{API}/api/v1/playstation`
- **Autenticação:** a mesma da app: cookie `access_token` e o fluxo de refresh existente. Pedidos com `credentials: 'include'` / `withCredentials: true`.
- **Permissões:** qualquer utilizador autenticado (STUDENT, STAFF, ADMIN) pode chamar estes endpoints. Só cadetes conseguem, na prática, reservar (os critérios de acesso exigem conta de cadete).
- **Respostas:** JSON. Sucesso com `{ success: true, data, ... }`.
- **Paginação** (listas): query `page` (≥1, default 1) e `perPage` (1–100, default 30). Resposta inclui:

```json
"pagination": { "page": 1, "perPage": 30, "total": 5, "totalPages": 1, "hasNextPage": false, "hasPreviousPage": false }
```

- **Mensagens de erro** já vêm **em português** e podem ser mostradas directamente.
- **Documentação interactiva:** `{API}/api/v1/docs`, secção **PlayStation**.

---

## 5. Modelos de dados

### 5.1 Regras (`PsRules`)

```ts
interface PsRules {
  timezone: string;            // "Africa/Luanda"
  openWeekdays: number[];      // 1 = segunda ... 7 = domingo; ex.: [1,2,3,4,5]
  openTime: string;            // "08:00"
  closeTime: string;           // "17:00"
  minAdvanceMin: number;       // 30 — antecedência mínima
  maxDailyMin: number;         // 60 — minutos por dia
  slotStepMin: number;         // 15 — horas de início e durações em múltiplos disto
  maxAdvanceDays: number;      // 7 — até quantos dias à frente se pode reservar
  maxUpcomingPerUser: number;  // 1 — reservas activas em simultâneo
  noShowGraceMin: number;      // 15 — tolerância para levantar
  maxPace: number;             // 22
  minEvaluations: number;      // 4 ("acima de 3")
  evaluationWindowDays: number;// 30
  requiredProjectSlugs: string[]; // projectos das órbitas (ex.: "42cursus-libft")
}
```

### 5.2 Elegibilidade (`PsEligibility`)

```ts
interface PsEligibility {
  eligible: boolean;
  criteria: PsCriterion[];          // sempre os 8, pela ordem a)…h)
  override: {                       // excepção dada pelo staff (pode ser null)
    mode: 'ALLOW' | 'DENY';
    reason: string;
    expiresAt: string | null;
  } | null;
  blockedBy: string | null;         // impedimento que nenhuma excepção dispensa (ex.: "Em freeze: …")
  checkedAt: string;                // quando foi calculado
  intraDataAt: string | null;       // data dos dados da Intra usados
  intraUnavailable: boolean;        // true = a Intra não respondeu agora
}

interface PsCriterion {
  id: 'a_cadet' | 'b_orbit' | 'c_pace' | 'd_evaluations'
    | 'e_disciplinary_history' | 'f_academic' | 'g_conduct' | 'h_active_sanction';
  article: string;   // "3.º-a"
  label: string;     // "Cadete da 42 Luanda" (texto pronto a mostrar)
  passed: boolean;
  detail: string;    // motivo, pronto a mostrar (ex.: "Projectos por validar: 42cursus-libft.")
}
```

Notas importantes:
- `label` e `detail` já vêm em português: **mostrar tal e qual**.
- O critério `f_academic` falha, com o motivo em `detail`, quando o cadete está: em blackhole ou com a conta fechada; **em freeze**; com os **benefícios suspensos por incumprimento do pace**; ou com o prazo da milestone ultrapassado. O bloqueio manual do staff falha o critério `g_conduct` (e, nesse caso, o cadete nem consegue entrar na app).
- Com `override.mode === 'ALLOW'` o cadete pode ser elegível mesmo com critérios de avaliação a falhar (decisão do staff). Com `DENY` não é elegível mesmo que cumpra tudo; `override.reason` explica porquê.
- `blockedBy` preenchido = **impedimento** (bloqueio, medida disciplinar, freeze, suspensão por pace, blackhole, restrição do staff). Mostrar este texto em destaque: é o motivo principal. Enquanto existir, o cadete não pode reservar e as reservas que já tinha são **canceladas automaticamente** (aparecem como canceladas, com o motivo em `cancelReason`).
- Quando `intraUnavailable === true` e os critérios b) ou d) falham, a causa pode ser a Intra estar em baixo. Mostrar *"Não foi possível consultar a Intra. Tenta mais tarde."*

### 5.3 Disponibilidade (`PsAvailability`)

```ts
interface PsAvailability {
  date: string;              // "2026-10-12"
  timezone: string;
  isOpenDay: boolean;        // false = dia sem utilização (ex.: sábado)
  openTime: string;
  closeTime: string;
  slotStepMin: number;
  maxDailyMin: number;
  minAdvanceMin: number;
  blackouts: { startsAt: string; endsAt: string; reason: string }[]; // exames, eventos…
  consoles: {
    id: string;
    name: string;
    busy: { startsAt: string; endsAt: string }[]; // ocupado (sem dizer por quem)
    free: { startsAt: string; endsAt: string }[]; // blocos livres já a partir de "agora + 30 min"
  }[];
}
```

`free` já exclui: o passado, os próximos `minAdvanceMin` minutos, as reservas existentes e os períodos bloqueados. Os blocos contíguos vêm juntos (ex.: 09:30–11:00).

### 5.4 Reserva (`PsReservation`)

```ts
interface PsReservation {
  id: string;
  userId: string;
  consoleId: string;
  gameId: string | null;
  startsAt: string;
  endsAt: string;           // inclui prolongamentos dados pelo staff
  durationMin: number;      // duração pedida
  extendedMin: number;      // minutos de prolongamento
  status: 'RESERVED' | 'CHECKED_OUT' | 'RETURNED' | 'CANCELLED' | 'NO_SHOW';
  checkedOutAt: string | null;
  identityVerified: boolean;
  returnedAt: string | null;
  returnCondition: 'GOOD' | 'DAMAGED' | null;
  returnNotes: string | null;
  cancelledAt: string | null;
  cancelReason: string | null; // motivo (ex.: "Período indisponível: Exame Rank 03.")
  createdAt: string;
  updatedAt: string;
  console: { id: string; name: string };
  game: { id: string; title: string } | null;
  participants: PsReservationParticipant[]; // responsável e colegas identificados
  // Também presentes, sem uso na app: checkedOutById, returnedById, cancelledById
}

interface PsReservationParticipant {
  id: string;
  userId: string;
  user: { id: string; intraId: number; login: string; displayName: string; imageUrl: string | null };
}
```

### 5.5 Jogo (`PsGame`)

```ts
interface PsGame {
  id: string;
  title: string;
  category: string | null;
  pegiRating: number | null;  // 3, 7, 12, 16, 18
  maxPlayers: number;
  description: string | null;
  active: boolean;            // na app só aparecem os activos
}
```

### 5.6 Denúncia (`PsReport`) e medida disciplinar (`PsSanction`)

```ts
interface PsReport {
  id: string;
  category: 'CONDUCT' | 'DAMAGE' | 'RULES' | 'CONTENT' | 'OTHER';
  description: string;
  reportedLogin: string | null;
  reservationId: string | null;
  status: 'OPEN' | 'IN_REVIEW' | 'RESOLVED' | 'DISMISSED';
  resolutionNote: string | null; // conclusão do staff
  createdAt: string;
  updatedAt: string;
}

interface PsMySanction {
  id: string;
  type: 'ACCESS_SUSPENSION' | 'WARNING' | 'COMPENSATION' | 'OTHER';
  severity: 'MINOR' | 'SERIOUS';
  reason: string;
  articleViolated: string | null;
  startsAt: string;
  endsAt: string | null;        // null = sem data de fim
  revokedAt: string | null;     // revogada pelo staff
  createdAt: string;
  inForce: boolean;             // em vigor neste momento
}
```

---

## 6. Tradução dos valores (labels)

```ts
export const RESERVATION_STATUS_LABEL = {
  RESERVED: 'Reservada',
  CHECKED_OUT: 'Em curso',
  RETURNED: 'Concluída',
  CANCELLED: 'Cancelada',
  NO_SHOW: 'Falta',
};

export const RESERVATION_STATUS_COLOR = {
  RESERVED: 'blue', CHECKED_OUT: 'green', RETURNED: 'gray', CANCELLED: 'gray', NO_SHOW: 'red',
};

export const REPORT_CATEGORY_LABEL = {
  CONDUCT: 'Conduta (Art. 6.º)',
  DAMAGE: 'Danos no equipamento (Art. 7.º)',
  RULES: 'Incumprimento das regras (Art. 4.º)',
  CONTENT: 'Conteúdos impróprios (Art. 6.º)',
  OTHER: 'Outro',
};

export const REPORT_STATUS_LABEL = {
  OPEN: 'Recebida',
  IN_REVIEW: 'Em análise',
  RESOLVED: 'Resolvida',
  DISMISSED: 'Arquivada',
};

export const SANCTION_TYPE_LABEL = {
  ACCESS_SUSPENSION: 'Suspensão do acesso',
  WARNING: 'Admoestação',
  COMPENSATION: 'Indemnização por danos',
  OTHER: 'Outra medida',
};

export const SANCTION_SEVERITY_LABEL = { MINOR: 'Leve', SERIOUS: 'Grave' };

export const WEEKDAY_LABEL = { 1: 'Seg', 2: 'Ter', 3: 'Qua', 4: 'Qui', 5: 'Sex', 6: 'Sáb', 7: 'Dom' };
```

---

## 7. Endpoints

Todos com o prefixo `{API}/api/v1/playstation`.

### 7.1 `GET /rules` — regras em vigor

Resposta `200`: `{ "success": true, "data": PsRules }`

Usar para os textos de ajuda e para limitar o calendário/duração. Pode ser guardado em cache durante a sessão.

### 7.2 `GET /games` — catálogo de jogos aprovados

Resposta `200`: `{ "success": true, "data": PsGame[] }` (só activos, ordenados por título).

### 7.3 `GET /me/eligibility` — "Posso usar?"

Query opcional: `refresh=true` para voltar a consultar a Intra (no máximo uma vez a cada 5 minutos; pedidos mais frequentes devolvem os últimos dados).

Resposta `200`:
```json
{
  "success": true,
  "data": {
    "eligible": false,
    "criteria": [
      { "id": "a_cadet", "article": "3.º-a", "label": "Cadete da 42 Luanda", "passed": true, "detail": "Cadete do campus." },
      { "id": "b_orbit", "article": "3.º-b", "label": "2.ª Órbita do Holy Graph concluída", "passed": true, "detail": "Todos os projectos das órbitas validados." },
      { "id": "c_pace", "article": "3.º-c", "label": "Ritmo igual ou inferior a 22", "passed": true, "detail": "Pace 22." },
      { "id": "d_evaluations", "article": "3.º-d", "label": "Pelo menos 4 avaliações feitas nos últimos 30 dias", "passed": false, "detail": "2 avaliação(ões) feita(s) nos últimos 30 dias." },
      { "id": "e_disciplinary_history", "article": "3.º-e", "label": "Sem histórico disciplinar grave", "passed": true, "detail": "Sem registos graves." },
      { "id": "f_academic", "article": "3.º-f", "label": "Situação académica regular, sem atrasos graves", "passed": true, "detail": "Situação regular." },
      { "id": "g_conduct", "article": "3.º-g", "label": "Comportamento adequado", "passed": true, "detail": "Sem bloqueios." },
      { "id": "h_active_sanction", "article": "3.º-h", "label": "Sem sanção disciplinar em vigor", "passed": true, "detail": "Sem sanções em vigor." }
    ],
    "override": null,
    "blockedBy": null,
    "checkedAt": "2026-10-12T09:00:00.000Z",
    "intraDataAt": "2026-10-12T08:10:00.000Z",
    "intraUnavailable": false
  }
}
```

> A primeira consulta do dia pode demorar alguns segundos (vai à Intra). As seguintes são rápidas (dados guardados até 6 horas).

### 7.4 `GET /availability?date=AAAA-MM-DD` — calendário de um dia

Resposta `200`: `{ "success": true, "data": PsAvailability }`

Erro `400` se `date` não estiver no formato `AAAA-MM-DD`.

### 7.5 `POST /reservations` — reservar

Body:
```json
{
  "startsAt": "2026-10-12T10:00:00+01:00",
  "durationMin": 60,
  "gameId": "cm123game",
  "participantLogins": ["mfreitas", "jdoe"]
}
```

| Campo | Regras |
|---|---|
| `startsAt` | ISO 8601 **com fuso horário** (`+01:00`). Múltiplo de `slotStepMin` (ex.: 10:00, 10:15). ≥ agora + 30 min. Dentro do horário. |
| `durationMin` | Múltiplo de `slotStepMin`, ≤ `maxDailyMin`. O fim tem de ficar até `closeTime`. |
| `gameId` | Opcional. Tem de ser um jogo activo do catálogo. |
| `participantLogins` | Opcional para compatibilidade. Logins dos colegas que também vão jogar; o responsável é incluído automaticamente. Todos têm de existir na CheckCadete, cumprir os critérios e caber no `maxPlayers` do jogo. |

Resposta `201`:
```json
{
  "success": true,
  "message": "Reserva confirmada. Levanta a consola na recepção com o teu Passe de Identificação de Cadete.",
  "data": PsReservation
}
```

Erros:

| Status | Quando | Formato |
|---|---|---|
| `400` | Horário inválido: antecedência, fora do horário, dia fechado, duração, período bloqueado, jogo inválido, data sem fuso | `{ "message": "A requisição tem de ser feita com pelo menos 30 minutos de antecedência." }` (ou `message: string[]` em erros de formato) |
| `403` | Não cumpre os critérios de acesso | `{ message, criteria, override, blockedBy }` (ver abaixo) |
| `409` | Já tem uma reserva activa; limite diário; horário ocupado; sem consolas | `{ "message": "Esse horário já está reservado. Escolhe outro horário livre." }` |

Todos os participantes são validados na criação e novamente no levantamento. O frontend deve enviar sempre a lista completa de jogadores conhecidos; quando omitida, a sessão é tratada como uma reserva apenas do responsável para manter compatibilidade com versões antigas.

Formato do `403`:
```json
{
  "message": "Não cumpres os critérios de acesso à PlayStation (Art. 3.º).",
  "criteria": [
    { "id": "f_academic", "article": "3.º-f", "label": "Situação académica regular, sem atrasos graves", "passed": false, "detail": "Em freeze: a PlayStation não está disponível durante o freeze." }
  ],
  "override": null,
  "blockedBy": "Em freeze: a PlayStation não está disponível durante o freeze."
}
```
`criteria` contém só os critérios que falham. Se `blockedBy` vier preenchido, mostrá-lo como motivo principal.

### 7.6 `GET /me/reservations` — as minhas reservas

Query: `scope` = `upcoming` | `past` | `all` (default `all`), `page`, `perPage`.

- `upcoming`: `RESERVED` e `CHECKED_OUT` que ainda não terminaram, da mais próxima para a mais distante.
- `past`: as restantes, da mais recente para a mais antiga.

Resposta `200`: `{ "success": true, "data": PsReservation[], "pagination": {...} }`

### 7.7 `POST /reservations/:reservationId/cancel` — cancelar

Body (opcional): `{ "reason": "Já não vou poder usar." }`

Resposta `200`: `{ "success": true, "message": "Reserva cancelada.", "data": PsReservation }`

Erros: `404` (não é tua / não existe), `409` (já começou, ou não está `RESERVED`).

### 7.8 `POST /reports` — denunciar

Body:
```json
{
  "category": "CONDUCT",
  "description": "Durante a sessão das 14h o comando foi atirado ao chão.",
  "reportedLogin": "jdoe",
  "reservationId": "cm123res",
  "anonymous": false
}
```

| Campo | Regras |
|---|---|
| `category` | Obrigatório (ver labels) |
| `description` | Obrigatório, máx. 2000 caracteres |
| `reportedLogin` | Opcional, login do cadete denunciado |
| `reservationId` | Opcional |
| `anonymous` | Opcional (default `false`) |

Resposta `201`:
- Identificada: `{ success, message, data: PsReport }`
- Anónima: `{ success, message, data: { id, status, createdAt } }` — **não aparece** em "As minhas denúncias".

### 7.9 `GET /me/reports` — as minhas denúncias

Query: `status` (opcional), `page`, `perPage`. Só as **não anónimas**.

Resposta `200`: `{ "success": true, "data": PsReport[], "pagination": {...} }`

### 7.10 `GET /me/sanctions` — as minhas medidas disciplinares

Resposta `200`: `{ "success": true, "data": PsMySanction[] }` (mais recentes primeiro).

---

## 8. Ecrãs a construir

Secção nova na app: **PlayStation** (ícone de comando).

### 8.1 Início PlayStation (`/playstation`)

Ao abrir, chamar em paralelo: `GET /rules`, `GET /me/eligibility`, `GET /me/reservations?scope=upcoming&perPage=1`.

Mostrar, por esta ordem:

1. **Cartão "A minha próxima reserva"** (se existir):
   - Data, hora de início e fim (hora de Luanda), consola, jogo.
   - Estado (badge).
   - Se `RESERVED`: *"Levanta a consola na recepção com o teu Passe de Identificação. Tolerância: {noShowGraceMin} min após o início."* e botão **Cancelar** (só se `startsAt` ainda não passou).
   - Se `CHECKED_OUT`: *"Sessão em curso até {endsAt}."* e um contador decrescente (apenas visual).
2. **Cartão "Posso usar?"**:
   - `eligible === true`: verde, *"Cumpres os critérios de acesso."* e botão **Reservar** (desactivado se já tiver uma reserva activa e `maxUpcomingPerUser` for 1).
   - `eligible === false`: vermelho, *"Ainda não podes usar a PlayStation."* + lista dos critérios com `passed === false` (label + detail). Se `override?.mode === 'DENY'`, mostrar `override.reason`.
   - Link **Ver todos os critérios** → 8.2.
3. **Regras resumidas** (a partir de `/rules`): dias e horário, antecedência, máximo por dia.
4. Atalhos: **As minhas reservas**, **Jogos**, **Denunciar**, **As minhas medidas**.

### 8.2 Critérios de acesso (`/playstation/eligibility`)

- Lista dos 8 critérios: ícone ✔/✘, `label`, `detail`, artigo em letra pequena.
- `checkedAt` e `intraDataAt`: *"Dados da Intra de {hora}"*.
- Botão **Actualizar dados da Intra** → `GET /me/eligibility?refresh=true` (desactivar durante 5 min após usar).
- Se `intraUnavailable`: aviso amarelo *"A Intra não respondeu. Estamos a usar os últimos dados conhecidos."*
- Se existir `override`:
  - `ALLOW`: *"O staff concedeu-te acesso excepcional: {reason}"* (com a data de fim, se houver).
  - `DENY`: *"O teu acesso foi restringido pelo staff: {reason}"*.

Dicas por critério (opcional, texto de ajuda quando falha):

| Critério | Dica |
|---|---|
| `b_orbit` | "Valida os projectos em falta na Intra." |
| `c_pace` | "Ajusta o teu ritmo na Intra para o valor exigido." |
| `d_evaluations` | "Faz mais avaliações como avaliador." |
| `f_academic` | Depende do `detail`: em freeze → "Disponível de novo quando o freeze terminar."; suspensão por pace → "Cumpre o pace exigido para recuperares os benefícios."; restantes → "Fala com a equipa pedagógica sobre a tua situação." |
| `g_conduct`, `h_active_sanction`, `e_disciplinary_history` | "Fala com o staff." |

### 8.3 Reservar (`/playstation/book`)

Fluxo em 3 passos:

**Passo 1 — Dia**
- Calendário com os próximos `maxAdvanceDays` dias.
- Desactivar dias fora de `openWeekdays`.
- Ao escolher um dia → `GET /availability?date=…`.

**Passo 2 — Hora e duração**
- Mostrar os blocos livres (`consoles[].free`). Com mais do que uma consola, juntar os blocos de todas (o cadete não escolhe a consola: a API atribui uma livre).
- Mostrar os períodos bloqueados (`blackouts`) com o motivo (ex.: "Exame Rank 03").
- Selector de **hora de início** em passos de `slotStepMin`, apenas dentro de blocos livres.
- Selector de **duração** (`slotStepMin` … `maxDailyMin`), limitado ao fim do bloco livre escolhido.
- Se `isOpenDay === false` ou não houver blocos livres: *"Não há horários disponíveis neste dia."*

**Passo 3 — Confirmar**
- Resumo: dia, início, fim, duração.
- Jogo (opcional): lista de `GET /games`.
- Lembrete: *"Levanta a consola na recepção com o teu Passe de Identificação de Cadete. Se não aparecer até {noShowGraceMin} min após o início, a reserva conta como falta."*
- Botão **Confirmar reserva** → `POST /reservations`.
- Sucesso → mostrar `message` e ir para o Início PlayStation.
- Erro `409` "já reservado" → voltar ao passo 2 e recarregar a disponibilidade (alguém reservou entretanto).
- Erro `403` → mostrar os critérios em falta (como em 8.1).

### 8.4 As minhas reservas (`/playstation/reservations`)

- Separadores **Próximas** (`scope=upcoming`) e **Histórico** (`scope=past`).
- Cada linha: data, horas, consola, jogo, estado (badge).
- `CANCELLED`: mostrar `cancelReason` (ex.: cancelada por um exame).
- `RETURNED` com `returnCondition === 'DAMAGED'`: mostrar *"Devolvida com danos"*.
- `extendedMin > 0`: *"Prolongada {extendedMin} min"*.
- Botão **Cancelar** apenas em `RESERVED` com `startsAt` no futuro (com confirmação).

### 8.5 Jogos (`/playstation/games`)

Lista/grelha do catálogo: título, categoria, PEGI, nº de jogadores, descrição.

### 8.6 Denunciar (`/playstation/report`)

Formulário:
- Categoria (select, labels da secção 6).
- Descrição (textarea, obrigatória, contador até 2000).
- Login do cadete envolvido (opcional).
- Reserva relacionada (opcional: select com as reservas do próprio).
- Checkbox **Denúncia anónima**, com o aviso: *"Se for anónima, o teu nome não fica guardado e não poderás acompanhar a denúncia."*

Após enviar: mostrar `message`.

### 8.7 As minhas denúncias (`/playstation/reports`)

Lista: data, categoria, estado, conclusão (`resolutionNote`) quando houver.

### 8.8 As minhas medidas (`/playstation/sanctions`)

Lista: tipo, gravidade, motivo, artigo, período (`startsAt` – `endsAt` ou "sem data de fim").
- Badge **Em vigor** quando `inForce`.
- **Revogada** quando `revokedAt`.

---

## 9. Datas, horas e fuso horário

- Todas as datas chegam em **UTC** (`"2026-10-12T09:00:00.000Z"`). Mostrar **sempre em hora de Luanda**, independentemente do fuso do telemóvel:

```ts
const formatLuanda = (iso: string) =>
  new Intl.DateTimeFormat('pt-PT', {
    timeZone: 'Africa/Luanda', dateStyle: 'short', timeStyle: 'short',
  }).format(new Date(iso));
```

- Ao **enviar** `startsAt`, incluir o fuso de Luanda (`+01:00`, sem hora de Verão). A API recusa datas sem fuso.

```ts
// date = "2026-10-12", time = "10:00"
const startsAt = `${date}T${time}:00+01:00`;
```

- O parâmetro `date` de `/availability` é o **dia em Luanda** (`AAAA-MM-DD`). Para "hoje":

```ts
const todayLuanda = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Luanda' }).format(new Date()); // "2026-10-12"
```

---

## 10. Tratamento de erros

| Status | Significado | O que mostrar |
|---|---|---|
| `400` | Pedido inválido | `message` (string ou array de strings) |
| `401` | Sessão expirada | Fluxo de refresh/login habitual |
| `403` | Não cumpre os critérios (só em `POST /reservations`) | `message` + lista `criteria` |
| `404` | Não encontrado | `message` |
| `409` | Conflito (horário ocupado, limite diário, reserva activa, reserva já começou) | `message` |
| `5xx` | Erro do servidor | *"Ocorreu um erro. Tenta novamente."* |

```ts
function errorMessage(body: any): string {
  if (Array.isArray(body?.message)) return body.message.join('\n');
  return body?.message ?? 'Ocorreu um erro inesperado.';
}
```

---

## 11. Regras de interface obrigatórias

1. **Mostrar os horários sempre em hora de Luanda** e enviar `startsAt` com `+01:00`.
2. **Usar os valores de `/rules`** nos textos e limites (não escrever 30, 60, 22… fixos).
3. **Nunca deixar escolher horas fora dos blocos `free`**; ainda assim, tratar o `409` (alguém pode ter reservado entretanto) recarregando a disponibilidade.
4. **Mostrar sempre o motivo** quando o cadete não é elegível (`detail` dos critérios em falta) e quando uma reserva foi cancelada (`cancelReason`).
5. **Avisar claramente** sobre a denúncia anónima (não pode ser acompanhada).
6. **Confirmar antes de cancelar** uma reserva.
7. **Desactivar botões durante o pedido** para evitar reservas duplicadas por duplo clique.

---

## 12. Checklist de entrega

- [ ] Início PlayStation: próxima reserva, "Posso usar?", regras resumidas
- [ ] Critérios de acesso: 8 critérios, actualizar Intra (máx. 1×/5 min), avisos de Intra indisponível e de excepção
- [ ] Reservar: dia → hora e duração (só blocos livres, períodos bloqueados visíveis) → confirmar com jogo opcional
- [ ] Tratamento de `403` (critérios) e `409` (recarregar disponibilidade)
- [ ] As minhas reservas: próximas/histórico, motivo de cancelamento, cancelar com confirmação
- [ ] Catálogo de jogos
- [ ] Denunciar (com aviso de anonimato) e As minhas denúncias
- [ ] As minhas medidas (em vigor / revogada)
- [ ] Datas em hora de Luanda; `startsAt` com `+01:00`

**Testes sugeridos** (com a equipa de backend, em ambiente de testes):
- [ ] Reservar com menos de 30 min de antecedência → mensagem de erro
- [ ] Reservar 2 vezes → a segunda é recusada
- [ ] Cadete que não cumpre um critério → vê o critério e o motivo
- [ ] Telemóvel noutro fuso horário → as horas continuam em hora de Luanda
