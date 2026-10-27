# Guia de Integração Frontend — Suspensão Automática por Pace

**CheckCadete · 42 Luanda**
Destinatários: equipa de frontend (painel de administração e app de leitura de QR Code)

Este guia descreve os ecrãs a construir e a API que os suporta. O comportamento funcional (o que é uma regra, porque existe a simulação, etc.) está explicado no [manual do staff](./manual-suspensao-pace.md). Convém lê-lo primeiro, pelo menos as secções 1, 3, 7, 8 e 9.

---

## Índice

1. [Visão geral](#1-visão-geral)
2. [Autenticação, permissões e convenções](#2-autenticação-permissões-e-convenções)
3. [Modelos de dados](#3-modelos-de-dados)
4. [Tradução dos valores (labels)](#4-tradução-dos-valores-labels)
5. [Endpoints](#5-endpoints)
6. [Ecrãs a construir](#6-ecrãs-a-construir)
7. [Alterações em ecrãs existentes](#7-alterações-em-ecrãs-existentes)
8. [Regras de interface obrigatórias](#8-regras-de-interface-obrigatórias)
9. [Datas e fuso horário](#9-datas-e-fuso-horário)
10. [Tratamento de erros](#10-tratamento-de-erros)
11. [Checklist de entrega](#11-checklist-de-entrega)

---

## 1. Visão geral

O backend suspende automaticamente os **benefícios** (refeições e inscrição em eventos) dos estudantes cujo pace está acima do limite definido pelo staff numa **regra**. O estudante **continua a conseguir fazer login**.

O frontend precisa de:

| Onde | O quê |
|---|---|
| Painel de administração | Nova secção **Pace** com 5 ecrãs: Regras, Relatório da regra, Importar CSV, Estudantes, Histórico |
| App / ecrã de leitura de QR Code das refeições | Mostrar a mensagem de suspensão por pace (novo formato de erro) |
| App do estudante | Banner com a situação de pace do próprio estudante (suspenso / em risco) |
| Ecrã de inscrição de participantes em eventos | Mostrar a mensagem de erro devolvida (já é texto) |

Os webhooks da Intra (`/api/v1/webhooks/42/*`) **não são usados pelo frontend**.

---

## 2. Autenticação, permissões e convenções

- **Base URL:** `{API}/api/v1/pace-compliance`
- **Autenticação:** a mesma do resto do painel: cookie `access_token` (e o fluxo de refresh existente). Os pedidos têm de ir com `credentials: 'include'` / `withCredentials: true`.
- **Permissões:** todos os endpoints exigem o papel **ADMIN** ou **STAFF**, **excepto** `GET /me` (qualquer utilizador autenticado, ver [secção 5.3](#53-estudante-o-próprio)).
  - `401`: não autenticado → fluxo de login/refresh habitual.
  - `403`: autenticado mas sem permissão (ex.: estudante) → esconder a secção **Pace** no menu para quem não é ADMIN/STAFF.
- **Formato:** JSON (excepto a importação do CSV, que é `multipart/form-data`).
- **Datas:** strings ISO 8601 em UTC (ver [secção 9](#9-datas-e-fuso-horário), que tem pormenores importantes).
- **Paginação** (listas): query `page` (≥1, default 1) e `perPage` (1–100, default 30). Resposta com:

```json
"pagination": {
  "page": 1,
  "perPage": 30,
  "total": 164,
  "totalPages": 6,
  "hasNextPage": true,
  "hasPreviousPage": false
}
```

- **Documentação interactiva:** `{API}/api/v1/docs`, secção **Pace**.

---

## 3. Modelos de dados

### 3.1 `PaceRule`

```ts
interface PaceRule {
  id: string;
  name: string;
  cursusStartFrom: string;        // Data (ver secção 9): "2025-06-09T00:00:00.000Z"
  cursusStartTo: string;          // Data, inclusivo
  maxPace: number;                // Suspende se pace > maxPace
  enforceFrom: string;            // Data-hora: "2026-11-05T23:00:00.000Z" (= 06/11 00:00 em Luanda)
  mode: 'DRY_RUN' | 'ENFORCE';
  active: boolean;
  createdById: string | null;
  confirmedById: string | null;   // Quem activou
  confirmedAt: string | null;
  confirmedSuspensionCount: number | null; // Nº confirmado ao activar
  createdAt: string;
  updatedAt: string;
}
```

**Estado de uma regra** (para mostrar como badge):

| `active` | `mode` | Estado a mostrar |
|---|---|---|
| `false` | qualquer | **Desactivada** |
| `true` | `DRY_RUN` | **Simulação** |
| `true` | `ENFORCE` e `enforceFrom` no futuro | **Activa: aguarda o prazo** |
| `true` | `ENFORCE` e `enforceFrom` no passado | **Em vigor** |

### 3.2 `StudentPaceStatus` (estudante)

```ts
interface StudentPaceStatus {
  id: string;                     // "statusId" usado na isenção
  intraId: number | null;
  login: string | null;           // Pode ser null se só se conhece o intraId (mostrar "#<intraId>")
  campusId: number | null;
  cursusBeginDate: string | null; // Data
  pace: number | null;
  milestone: number | null;
  deadline: string | null;        // Data: prazo da milestone (da 42), apenas informativo
  cumulativeFreezeDays: number | null;
  paceActivated: boolean | null;
  isFrozen: boolean;
  blackholeStatus: string | null; // "still_running" | "blackholed"
  closedKind: string | null;      // null, "agu", "black_hole", ...
  paceSource: 'WEBHOOK' | 'CSV' | null;
  paceUpdatedAt: string | null;
  freezeUpdatedAt: string | null;
  exempt: boolean;
  exemptReason: string | null;
  suspended: boolean;
  suspendedAt: string | null;
  suspendedReason: string | null;
  suspendedByRuleId: string | null;
  createdAt: string;
  updatedAt: string;
}
```

### 3.3 `PaceAuditLog` (histórico)

```ts
interface PaceAuditLog {
  id: string;
  statusId: string;
  intraId: number | null;
  login: string | null;
  action: 'SUSPENDED' | 'RESTORED' | 'EXEMPTED' | 'EXEMPTION_REMOVED';
  trigger: 'WEBHOOK' | 'CSV' | 'CRON' | 'RULE_CHANGE' | 'MANUAL';
  reason: string;                 // Texto já em português, mostrar tal e qual
  pace: number | null;
  ruleId: string | null;
  performedById: string | null;   // null = automático
  performedBy: {                  // Quem fez a acção (só em GET /audit)
    id: string;
    login: string;
    displayName: string;
  } | null;
  createdAt: string;
}
```

> Mostrar `performedBy.displayName` (e o login em tooltip).
> - `performedById === null` → **"Automático"**.
> - `performedById` preenchido mas `performedBy === null` (o utilizador foi apagado) → **"Staff (removido)"**.
>
> As suspensões aplicadas no momento em que o staff activa uma regra, ou quando importa um CSV, ficam associadas a esse membro do staff. As da verificação automática e dos avisos da Intra ficam como "Automático".

### 3.4 `EnforcementSummary`

Devolvido por várias acções, com o efeito imediato da acção:

```ts
interface EnforcementSummary {
  evaluated: number;            // Estudantes avaliados
  suspended: number;            // Novas suspensões
  restored: number;             // Suspensões levantadas
  blockedBySafetyLimit: number; // Suspensões travadas pelo limite de segurança
}
```

Mostrar como mensagem após a acção, por exemplo: *"2 suspenso(s), 1 reposto(s)."* Se `blockedBySafetyLimit > 0`, mostrar um **aviso** (ver [secção 8](#8-regras-de-interface-obrigatórias)).

---

## 4. Tradução dos valores (labels)

```ts
export const RULE_MODE_LABEL = {
  DRY_RUN: 'Simulação',
  ENFORCE: 'Activa',
};

// Chaves de totals.skipped no relatório
export const SKIP_REASON_LABEL = {
  NO_RULE: 'Sem regra activa',
  OTHER_CAMPUS: 'Outro campus',
  EXEMPT: 'Isento pelo staff',
  BLACKHOLED: 'Em blackhole',
  CLOSED: 'Conta fechada',
  FROZEN: 'Em freeze',
  PACE_NOT_ACTIVATED: 'Pace não activado',
  NO_PACE_DATA: 'Sem dados de pace',
};

export const AUDIT_ACTION_LABEL = {
  SUSPENDED: 'Suspenso',
  RESTORED: 'Reposto',
  EXEMPTED: 'Isento',
  EXEMPTION_REMOVED: 'Isenção removida',
};

export const AUDIT_TRIGGER_LABEL = {
  WEBHOOK: 'Aviso da Intra',
  CSV: 'Importação de CSV',
  CRON: 'Verificação automática',
  RULE_CHANGE: 'Alteração de regra',
  MANUAL: 'Acção manual',
};

export const PACE_SOURCE_LABEL = {
  WEBHOOK: 'Aviso da Intra',
  CSV: 'CSV do SMT',
};

export const BLACKHOLE_STATUS_LABEL = {
  still_running: 'Activo',
  blackholed: 'Blackhole',
};
// closedKind: mostrar o valor tal e qual (ex.: "agu"), ou "—" quando null
```

Cores sugeridas para as acções do histórico: Suspenso = vermelho, Reposto = verde, Isento / Isenção removida = cinzento ou azul.

---

## 5. Endpoints

Todos com o prefixo `{API}/api/v1/pace-compliance`.

### 5.1 Regras

#### `GET /rules`: listar regras

Resposta `200`:
```json
{ "success": true, "data": [PaceRule, ...] }
```
Ordenadas: activas primeiro, depois pela data de início mais recente.

#### `POST /rules`: criar regra

Body:
```json
{
  "name": "Turma 2 – Pace 18",
  "cursusStartFrom": "2025-06-09",
  "cursusStartTo": "2025-06-09",
  "maxPace": 18,
  "enforceFrom": "2026-11-06T00:00:00+01:00"
}
```

| Campo | Regras de validação |
|---|---|
| `name` | Obrigatório, texto, máx. 100 caracteres |
| `cursusStartFrom` / `cursusStartTo` | Obrigatórios, formato `AAAA-MM-DD`, `from` ≤ `to` |
| `maxPace` | Opcional (default 18), inteiro 1–60 |
| `enforceFrom` | Obrigatório, ISO 8601 **com fuso horário** (`+01:00` ou `Z`). Ver [secção 9](#9-datas-e-fuso-horário) |

Resposta `201`:
```json
{
  "success": true,
  "message": "Regra criada em modo de simulação. Consulte o relatório antes de a activar.",
  "data": PaceRule
}
```

Erros: `400` (validação), `409` (*"As datas sobrepõem-se à regra activa \"…\"."*).

> A regra é **sempre criada em simulação**. Depois de criar, redireccionar para o **Relatório** da regra.

#### `PATCH /rules/:ruleId`: alterar ou desactivar

Body: qualquer subconjunto dos campos de criação, mais `active: boolean`.

- Regra em `ENFORCE`: **só** aceita `{ "active": false }`. Qualquer outra alteração devolve `409` *"A regra está em vigor. Passe-a para simulação (dry-run) antes de a alterar."*
- `{ "active": false }` desactiva a regra, volta a `DRY_RUN` e **levanta as suspensões** da regra.
- `{ "active": true }` reactiva a regra (fica em `DRY_RUN` e é preciso activar de novo).

Resposta `200`:
```json
{ "success": true, "message": "Regra actualizada.", "data": PaceRule, "enforcement": EnforcementSummary }
```

Erros: `400`, `404`, `409` (regra em vigor ou datas sobrepostas).

#### `GET /rules/:ruleId/preview`: relatório (simulação)

Resposta `200`:
```json
{
  "success": true,
  "data": {
    "rule": PaceRule,
    "deadlinePassed": false,
    "totals": {
      "students": 164,
      "wouldSuspend": 114,
      "compliant": 16,
      "skipped": { "BLACKHOLED": 34 }
    },
    "expectedSuspensions": 114,
    "oldestPaceData": "2026-10-07T10:12:00.000Z",
    "wouldSuspend": [
      {
        "statusId": "cm...",
        "intraId": 123456,
        "login": "jdoe",
        "pace": 24,
        "milestone": 4,
        "deadline": "2026-10-23T00:00:00.000Z",
        "paceSource": "CSV",
        "paceUpdatedAt": "2026-10-07T10:12:00.000Z",
        "currentlySuspended": false
      }
    ]
  }
}
```

Notas:
- O relatório **ignora o prazo**: mostra quem seria suspenso quando o prazo passar.
- `totals.skipped` só tem as chaves com contagem > 0.
- `expectedSuspensions` é o número a enviar para activar.
- `wouldSuspend` **não é paginado** (uma turma tem centenas de estudantes, no máximo). Paginar ou filtrar no cliente.
- Funciona com a regra em qualquer estado (incluindo desactivada).

#### `POST /rules/:ruleId/enforce`: activar

Body:
```json
{ "expectedSuspensions": 114 }
```

Resposta `200`:
```json
{
  "success": true,
  "message": "Regra activada: as suspensões são aplicadas a partir de 2026-11-05T23:00:00.000Z.",
  "data": PaceRule,
  "enforcement": EnforcementSummary
}
```
(Se o prazo já passou: *"Regra em vigor: as suspensões foram aplicadas."*)

> A `message` contém a data em UTC. É preferível o frontend construir a sua própria mensagem com `rule.enforceFrom` formatado em hora de Luanda.

Erros:
- `409` com o número actual, quando os dados mudaram depois de o relatório ser carregado:
  ```json
  {
    "message": "O relatório indica agora 112 estudante(s) a suspender, mas foi confirmado 114. Reveja o relatório e confirme de novo.",
    "expectedSuspensions": 112
  }
  ```
  → recarregar o relatório e pedir nova confirmação. **Nunca** reenviar automaticamente com o novo número.
- `409` *"A regra está desactivada."*
- `404`.

#### `POST /rules/:ruleId/dry-run`: voltar à simulação

Sem body. Levanta **todas** as suspensões da regra.

Resposta `200`:
```json
{ "success": true, "message": "Regra em modo de simulação.", "data": PaceRule, "enforcement": EnforcementSummary }
```

#### `POST /evaluate`: reavaliar todos agora

Sem body. Resposta `200`: `EnforcementSummary` (directamente, sem `success`/`data`).
Erro `409`: *"Já existe uma avaliação do pace em curso."* → mostrar e permitir tentar de novo.

### 5.2 Dados

#### `POST /import`: importar CSV do SMT

`multipart/form-data`, campo **`file`**. Máx. 5 MB. Aceitar `.csv`.

```ts
const form = new FormData();
form.append('file', file);
await fetch(`${API}/api/v1/pace-compliance/import`, {
  method: 'POST',
  body: form,
  credentials: 'include',
});
```

Resposta `200`:
```json
{
  "success": true,
  "message": "164 estudante(s) importado(s) com sucesso.",
  "totalRows": 164,
  "imported": 164,
  "skippedOtherCampus": 0,
  "enforcement": EnforcementSummary
}
```

Erros `400` (nada é importado). Há três formatos:

```json
// Colunas em falta
{
  "message": "Faltam colunas no CSV: pace, deadline. Seleccione-as em \"Columns\" no SMT.",
  "requiredColumns": ["login", "blackhole_status", "closed", "campus_name", "start_cursus", "pace", "milestone", "deadline"]
}

// Linhas com erros (no máximo 50 listadas)
{
  "message": "O ficheiro tem 2 linha(s) com erros; nada foi importado.",
  "errors": [
    { "line": 7, "message": "Campo pace inválido: \"x\"" },
    { "line": 12, "message": "Login jdoe repetido." }
  ]
}

// Outros: mensagem simples
{ "message": "Nenhuma linha do campus \"42 Luanda\". Verifique o filtro \"Campus\" no SMT.", "error": "Bad Request", "statusCode": 400 }
```

→ Mostrar `message` e, se existir, a lista `errors` numa tabela (Linha / Problema).

#### `GET /students`: estado dos estudantes

Query: `page`, `perPage`, `suspended` (`"true"` | `"false"`, opcional), `search` (login, parcial, opcional, máx. 50).

Resposta `200`:
```json
{ "success": true, "data": [StudentPaceStatus, ...], "pagination": { ... } }
```
Ordenação: suspensos primeiro, depois por login.

#### `PATCH /students/:statusId/exemption`: isentar / retirar isenção

Body:
```json
{ "exempt": true, "reason": "Situação de saúde acompanhada pela pedagogia." }
```
- `exempt: true` → `reason` **obrigatório** (máx. 500).
- `exempt: false` → `reason` opcional.

Resposta `200`:
```json
{ "success": true, "message": "Estudante isento.", "enforcement": EnforcementSummary }
```
Erros: `400` (*"Indique o motivo da isenção."*), `404`.

> A resposta não traz o estudante actualizado. Recarregar a linha ou a lista.

#### `GET /audit`: histórico

Query: `page`, `perPage`, `login` (exacto, opcional).

Resposta `200`:
```json
{ "success": true, "data": [PaceAuditLog, ...], "pagination": { ... } }
```
Ordenado do mais recente para o mais antigo. Cada entrada inclui `performedBy` (ver [secção 3.3](#33-paceauditlog-histórico)).

### 5.3 Estudante (o próprio)

#### `GET /me`: situação de pace do utilizador autenticado

**Excepção às permissões:** este endpoint está disponível para **qualquer utilizador autenticado** (STUDENT, STAFF, ADMIN). Para STAFF/ADMIN devolve normalmente `tracked: false`.

Resposta `200` sem dados de pace:
```json
{ "success": true, "data": { "tracked": false, "situation": "NOT_EVALUATED" } }
```

Resposta `200` com dados:
```json
{
  "success": true,
  "data": {
    "tracked": true,
    "situation": "AT_RISK",
    "notEvaluatedReason": null,
    "pace": 22,
    "milestone": 5,
    "milestoneDeadline": "2027-03-12T00:00:00.000Z",
    "isFrozen": false,
    "suspendedAt": null,
    "suspendedReason": null,
    "dataUpdatedAt": "2026-10-07T10:12:00.000Z",
    "rule": {
      "name": "Turma 2 – Pace 18",
      "maxPace": 18,
      "enforceFrom": "2026-11-05T23:00:00.000Z"
    }
  }
}
```

```ts
type MyPaceSituation = 'SUSPENDED' | 'AT_RISK' | 'COMPLIANT' | 'NOT_EVALUATED';

interface MyPaceStatus {
  tracked: boolean;
  situation: MyPaceSituation;
  // Os campos abaixo só existem quando tracked === true
  notEvaluatedReason?: keyof typeof SKIP_REASON_LABEL | null; // Só quando NOT_EVALUATED
  pace?: number | null;
  milestone?: number | null;
  milestoneDeadline?: string | null;  // Data (secção 9.1)
  isFrozen?: boolean;
  suspendedAt?: string | null;
  suspendedReason?: string | null;
  dataUpdatedAt?: string | null;
  rule?: { name: string; maxPace: number; enforceFrom: string } | null;
}
```

| `situation` | Significado |
|---|---|
| `SUSPENDED` | Benefícios suspensos neste momento |
| `AT_RISK` | Acima do pace, mas ainda não suspenso (o prazo não passou ou a regra está em simulação) |
| `COMPLIANT` | Cumpre o pace da regra da sua turma |
| `NOT_EVALUATED` | Não avaliado (sem regra para a turma, freeze, blackhole, isento, sem dados…) |

> Por privacidade, o motivo de uma isenção (`exemptReason`) **não** é devolvido ao estudante. Para um estudante isento, `situation` é `NOT_EVALUATED` com `notEvaluatedReason: "EXEMPT"`.

---

## 6. Ecrãs a construir

Secção nova no menu do painel: **Pace**, visível apenas para ADMIN/STAFF.

### 6.1 Regras (`/pace/rules`)

**Dados:** `GET /rules`

**Tabela:**

| Coluna | Fonte |
|---|---|
| Nome | `name` |
| Turma (início do cursus) | `cursusStartFrom` – `cursusStartTo` (uma só data se forem iguais) |
| Pace máximo | `maxPace` |
| Prazo | `enforceFrom` em hora de Luanda |
| Estado | Badge segundo a tabela da [secção 3.1](#31-pacerule) |
| Confirmado | `confirmedSuspensionCount` e `confirmedAt` (se activa) |
| Acções | Ver relatório · Editar · Desactivar/Reactivar |

**Acções:**
- **Nova regra** → formulário (6.2).
- **Ver relatório** → 6.3.
- **Editar** → formulário (6.2). Desactivado com tooltip *"Passe a regra para simulação para a poder alterar"* quando `mode === 'ENFORCE'`.
- **Desactivar** → `PATCH { active: false }`, com confirmação (ver [secção 8](#8-regras-de-interface-obrigatórias)).
- **Reactivar** → `PATCH { active: true }` e depois redireccionar para o relatório.

### 6.2 Criar / editar regra (modal ou página)

**Campos:**

| Campo | Controlo | Notas |
|---|---|---|
| Nome | Texto | Ajuda: *"Aparece no motivo que o estudante vê"* |
| Início do cursus: de | Date picker | |
| Início do cursus: até | Date picker | Default = igual a "de" |
| Pace máximo | Número (default 18) | Ajuda: *"Suspende quem tiver pace **maior** do que este valor"* |
| Prazo: data | Date picker | |
| Prazo: hora | Time picker (default 00:00) | Ajuda: *"Hora de Luanda. Fim do dia 5 = dia 6 às 00:00"* |

O frontend junta data + hora + `+01:00` e envia `enforceFrom` (ver [secção 9](#9-datas-e-fuso-horário)).

**Atalho útil (opcional):** botão *"Até ao fim do dia"* que, dada a data D, preenche o prazo com D+1 às 00:00.

**Após criar:** redireccionar para o relatório da nova regra.
**Após editar:** mostrar o `enforcement` e voltar ao relatório.

### 6.3 Relatório da regra (`/pace/rules/:id`)

É o ecrã mais importante: é aqui que o staff decide.

**Dados:** `GET /rules/:id/preview`

**Cabeçalho:**
- Nome, turma, pace máximo, prazo (hora de Luanda) e badge de estado.
- **Indicador do prazo:** "Prazo ainda não atingido" ou "Prazo ultrapassado" (`deadlinePassed`).
- **Frescura dos dados:** *"Dados mais antigos: 07/10/2026 11:12"* (`oldestPaceData`). Se tiver mais de **3 dias**, mostrar um aviso: *"Os dados podem estar desactualizados. Importe um CSV novo do SMT antes de activar."* com um link para o ecrã de importação.

**Cartões de totais:**
- Estudantes (`totals.students`)
- **A suspender** (`totals.wouldSuspend`): destaque a vermelho
- Cumprem (`totals.compliant`): verde
- Fora da avaliação: soma de `totals.skipped`, com o detalhe por motivo (labels da [secção 4](#4-tradução-dos-valores-labels))

**Tabela "A suspender"** (`wouldSuspend`):

| Coluna | Fonte |
|---|---|
| Login | `login` (ou `#intraId` se null) |
| Pace | `pace` |
| Milestone | `milestone` |
| Prazo da milestone | `deadline` (data) |
| Origem dos dados | `paceSource` + `paceUpdatedAt` |
| Já suspenso | `currentlySuspended` (✔ / —) |
| Acção | **Isentar** (abre o modal de isenção, 6.5) |

Pesquisa por login e ordenação por coluna no cliente. **Exportar CSV** no cliente (opcional, útil para a direcção).

**Botões de acção** (dependem do estado):

| Estado da regra | Botões |
|---|---|
| Simulação (activa) | **Activar regra** |
| Activa / Em vigor | **Voltar à simulação** |
| Desactivada | **Reactivar** |
| Sempre | **Actualizar relatório** (recarrega) |

**Fluxo "Activar regra"** (ver [secção 8](#8-regras-de-interface-obrigatórias)):
1. Modal com o resumo: *"Vai activar a regra «Turma 2 – Pace 18». **114 estudantes** perderão os benefícios a partir de **06/11/2026 às 00:00**."* (se `deadlinePassed`: *"…perderão os benefícios **imediatamente**."*)
2. Campo para **escrever** o número (não pré-preenchido). O botão "Activar" só fica activo quando o número escrito for igual a `expectedSuspensions`.
3. `POST /rules/:id/enforce` com o número escrito.
4. `200` → mostrar o `enforcement` e recarregar o relatório.
5. `409` com `expectedSuspensions` → fechar o modal, recarregar o relatório e mostrar *"Os dados mudaram desde que abriu o relatório. Reveja os números e confirme de novo."*

**Fluxo "Voltar à simulação":** modal de confirmação (ver [secção 8](#8-regras-de-interface-obrigatórias)), depois `POST /rules/:id/dry-run` e recarregar.

### 6.4 Importar CSV (`/pace/import`)

**Conteúdo:**
1. **Instruções curtas** (do manual, secção 6.2):
   - Intra → Student Management → Student Management Tool
   - Filtro **Campus = 42 Luanda** (não filtrar por pace)
   - Colunas obrigatórias: `login`, `blackhole_status`, `closed`, `campus_name`, `start_cursus`, `pace`, `milestone`, `deadline`
   - **Não abrir o ficheiro no Excel** antes de importar
2. **Zona de upload** (arrastar ou escolher ficheiro, `.csv`, máx. 5 MB).
3. Botão **Importar** (desactivado durante o envio, com spinner. Pode demorar alguns segundos com centenas de linhas).

**Resultado de sucesso:**
- *"164 estudantes importados."*
- Se `skippedOtherCampus > 0`: *"N linhas de outros campus foram ignoradas."*
- Efeito: *"X suspensos, Y repostos"* (`enforcement`). Se não houver regras activas, nada muda, e isso é normal.

**Resultado de erro:** a `message` em destaque e, se existir, a tabela `errors` (Linha / Problema). Reforçar: *"Nada foi importado. Corrija e importe de novo."*

### 6.5 Estudantes (`/pace/students`)

**Dados:** `GET /students`

**Filtros:** Todos / Suspensos / Não suspensos (`suspended`) e pesquisa por login (`search`, com debounce de 300 ms).

**Tabela:**

| Coluna | Fonte |
|---|---|
| Login | `login` (ou `#intraId`) |
| Turma | `cursusBeginDate` (data) |
| Pace | `pace` |
| Milestone | `milestone` |
| Estado Intra | Badges: `isFrozen` → "Freeze"; `blackholeStatus` → label; `closedKind` → "Fechada (agu)" |
| Situação | "Suspenso desde DD/MM" (vermelho) / "Isento" (azul) / "Normal" |
| Dados | `paceSource` + `paceUpdatedAt` |
| Acções | Isentar / Retirar isenção · Ver histórico |

**Detalhe** (expandir a linha ou drawer): `suspendedReason`, `exemptReason`, `deadline`, `cumulativeFreezeDays`, `paceActivated`, `freezeUpdatedAt`, `intraId`.

**Modal "Isentar":**
- Textarea **Motivo** (obrigatório, máx. 500), botão **Isentar**.
- `PATCH /students/:id/exemption` com `{ exempt: true, reason }`.
- Após sucesso: *"Estudante isento."* (+ *"Benefícios repostos."* se `enforcement.restored > 0`) e recarregar a linha.

**Modal "Retirar isenção":**
- Aviso: *"Se o estudante continuar acima do pace e o prazo já tiver passado, volta a ser suspenso imediatamente."*
- Motivo opcional.
- `PATCH` com `{ exempt: false, reason }`.

**Ver histórico** → ecrã 6.6 filtrado pelo login.

### 6.6 Histórico (`/pace/audit`)

**Dados:** `GET /audit` (filtro `login` opcional, vindo da URL `?login=`)

**Tabela:**

| Coluna | Fonte |
|---|---|
| Data / hora | `createdAt` (hora de Luanda) |
| Estudante | `login` |
| Acção | `action` (badge colorido) |
| Motivo | `reason` |
| Pace | `pace` |
| Origem | `trigger` (label) |
| Por | `performedBy?.displayName`, ou "Automático" / "Staff (removido)" (ver [secção 3.3](#33-paceauditlog-histórico)) |

Apenas leitura. Paginação no servidor.

---

## 7. Alterações em ecrãs existentes

### 7.1 Leitura de QR Code das refeições

`POST` de registo da refeição (endpoint existente). O `403` pode agora ter **dois formatos**:

```json
// Bloqueio manual (já existia)
{ "message": "Estudante bloqueado.", "reason": "…", "blockedUntil": "2026-12-01T00:00:00.000Z" }

// NOVO: suspensão por pace
{
  "message": "Benefícios suspensos por incumprimento do pace.",
  "reason": "Pace 22 acima do limite 18 (Turma 2 – Pace 18).",
  "blockedUntil": null,
  "paceSuspended": true
}
```

**O que fazer:**
- Se `paceSuspended === true`:
  - Título: **"Benefícios suspensos (pace)"**
  - Texto: o `reason`
  - Nota para quem está a ler o QR: *"A suspensão é automática e termina quando o estudante cumprir o pace."*
  - **Não** mostrar "até {blockedUntil}" (é `null` porque a suspensão não tem data de fim).
- Caso contrário, manter o comportamento actual do bloqueio manual.
- Usar uma cor/ícone diferente do bloqueio manual, para quem está no balcão perceber a diferença.

### 7.2 Inscrição de estudantes em eventos geridos

O endpoint existente devolve agora também `400` com a mensagem:

> *"Benefícios suspensos por incumprimento do pace. O estudante não pode ser inscrito neste evento."*

Se o ecrã já mostra o `message` dos erros `400`, **não é preciso alterar nada**. Confirmar apenas que a mensagem aparece por inteiro.

### 7.3 App do estudante: aviso de pace (novo)

Um estudante suspenso por pace **continua a conseguir entrar**. A app deve mostrar-lhe a sua situação usando `GET /pace-compliance/me` ([secção 5.3](#53-estudante-o-próprio)).

**Onde:** um cartão/banner no ecrã inicial do estudante. Chamar o endpoint ao abrir a app (e ao voltar ao ecrã inicial). Não é preciso polling.

**O que mostrar, segundo `situation`:**

| `situation` | Mostrar | Estilo |
|---|---|---|
| `SUSPENDED` | **"Os teus benefícios estão suspensos."** + `suspendedReason` + *"Desde {suspendedAt}. Os benefícios voltam automaticamente quando cumprires o pace {rule.maxPace}."* | Vermelho, sempre visível |
| `AT_RISK` | **"Atenção: estás acima do Pace {rule.maxPace}."** + *"O teu pace actual é {pace}. Se não cumprires até {rule.enforceFrom}, perdes o acesso aos benefícios."* | Laranja, sempre visível |
| `COMPLIANT` | Nada, ou um indicador discreto *"Pace {pace}: em dia"* | Verde, discreto |
| `NOT_EVALUATED` | Nada | — |

Notas:
- `rule.enforceFrom` em hora de Luanda ([secção 9.2](#92-datas-com-hora-momentos)). Para o texto "até…", é mais natural mostrar o **dia anterior** quando a hora é 00:00 (ex.: `2026-11-06 00:00` → "até ao fim do dia 05/11/2026").
- Em `AT_RISK`, `rule.enforceFrom` pode já ter passado (a regra ainda está em simulação pelo staff). Nesse caso, omitir a frase da data e mostrar apenas *"Estás acima do Pace {rule.maxPace}. Os teus benefícios podem ser suspensos."*
- `dataUpdatedAt` pode aparecer em letra pequena: *"Dados de {data}"*.
- Se `tracked === false`, não mostrar nada.
- Em caso de erro no pedido, **não mostrar nada** (o aviso é informativo, não pode impedir o uso da app).

### 7.4 Bloqueio manual

Sem alterações de contrato. Nota de comportamento: um bloqueio **temporário** cuja data já passou deixou de impedir o login (antes impedia até alguém desbloquear).

---

## 8. Regras de interface obrigatórias

Estas regras evitam erros graves (suspensões em massa ou levantamentos indevidos). **Não são opcionais.**

1. **Activar uma regra exige escrever o número.** O campo não pode vir pré-preenchido e o botão só fica activo quando o número escrito for igual a `expectedSuspensions`. O backend também valida, mas a interface tem de obrigar a ler.
2. **Em caso de `409` ao activar, nunca reenviar automaticamente** com o número novo. Recarregar o relatório e pedir nova confirmação.
3. **Antes de "Voltar à simulação" e de "Desactivar"**, mostrar um modal de confirmação com o número de estudantes que vão recuperar os benefícios (contar `wouldSuspend` com `currentlySuspended === true`, ou usar o total de suspensos dessa regra), por exemplo:
   > *"Os 114 estudantes suspensos por esta regra vão recuperar os benefícios imediatamente. Para voltar a aplicar a regra, terá de a activar e confirmar de novo."*
4. **Mostrar sempre a frescura dos dados** (`oldestPaceData`) no relatório, com aviso se for antiga.
5. **Se `blockedBySafetyLimit > 0`** em qualquer resposta, mostrar um alerta persistente:
   > *"N suspensão(ões) não foram aplicadas porque os dados indicam mais estudantes acima do pace do que o número confirmado. Reveja o relatório: se os dados estiverem correctos, volte à simulação e active de novo com o novo número; caso contrário, importe um CSV actualizado."*
6. **Isentar exige motivo** (validar no cliente antes de enviar).
7. **Mostrar o prazo sempre em hora de Luanda**, com a indicação "(hora de Luanda)".
8. **Editar uma regra em vigor está bloqueado na interface**, com a explicação no tooltip.
9. **Botões de acção ficam desactivados durante o pedido**, para evitar cliques duplos.

---

## 9. Datas e fuso horário

Há **dois tipos de datas**. Tratá-los de forma diferente é essencial para não mostrar o dia errado.

### 9.1 Datas sem hora (dias do calendário)

Campos: `cursusStartFrom`, `cursusStartTo`, `cursusBeginDate`, `deadline`.

Chegam como `"2025-06-09T00:00:00.000Z"`, mas representam **apenas um dia**.

✅ Mostrar a parte da data **em UTC**:
```ts
const formatDay = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/'); // "09/06/2025"
```
❌ **Não** usar `new Date(iso).toLocaleDateString()` sem `timeZone: 'UTC'`. Num computador com fuso negativo mostraria o dia anterior.

Ao **enviar** (criar/editar regra): `"AAAA-MM-DD"`, sem hora.

### 9.2 Datas com hora (momentos)

Campos: `enforceFrom`, `confirmedAt`, `suspendedAt`, `paceUpdatedAt`, `freezeUpdatedAt`, `createdAt`, `updatedAt`, `oldestPaceData`.

Mostrar **sempre em hora de Luanda**, seja qual for o fuso do computador:
```ts
const formatLuanda = (iso: string) =>
  new Intl.DateTimeFormat('pt-PT', {
    timeZone: 'Africa/Luanda',
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date(iso));
// "2026-11-05T23:00:00.000Z" → "06/11/2026, 00:00"
```

### 9.3 Enviar o prazo (`enforceFrom`)

O backend **exige** o fuso horário. Luanda é **UTC+01:00** todo o ano (sem hora de Verão). Construir assim:

```ts
// date = "2026-11-06" (date picker), time = "00:00" (time picker)
const enforceFrom = `${date}T${time}:00+01:00`; // "2026-11-06T00:00:00+01:00"
```

Ao **editar**, converter `rule.enforceFrom` para data e hora de Luanda para preencher os pickers:
```ts
const parts = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Africa/Luanda',
  year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hour12: false,
}).formatToParts(new Date(rule.enforceFrom));
const get = (t: string) => parts.find(p => p.type === t)!.value;
const date = `${get('year')}-${get('month')}-${get('day')}`;
const time = `${get('hour')}:${get('minute')}`;
```

---

## 10. Tratamento de erros

| Status | Quando | O que mostrar |
|---|---|---|
| `400` | Validação (DTO) | `message` é um **array** de strings: mostrar a lista |
| `400` | Regra de negócio / CSV | `message` é uma string; o CSV pode trazer também `errors` ou `requiredColumns` |
| `401` | Sessão expirada | Fluxo de refresh/login habitual |
| `403` | Sem permissão | *"Não tem permissão para esta acção."* |
| `404` | Regra ou estudante não existe | `message` e voltar à lista |
| `409` | Conflito (regra em vigor, sobreposição, número desactualizado, avaliação em curso) | `message`; no `enforce`, seguir o fluxo da [secção 6.3](#63-relatório-da-regra-pacerulesid) |
| `5xx` | Erro do servidor | *"Ocorreu um erro. Tente novamente; se persistir, contacte a equipa técnica."* |

Normalizar a mensagem:
```ts
function errorMessage(body: any): string {
  if (Array.isArray(body?.message)) return body.message.join('\n');
  return body?.message ?? 'Ocorreu um erro inesperado.';
}
```

Todas as mensagens do backend já vêm **em português** e podem ser mostradas directamente.

---

## 11. Checklist de entrega

**Painel de administração**
- [ ] Secção **Pace** no menu, visível só para ADMIN/STAFF
- [ ] Regras: lista com badges de estado, criar, editar (bloqueado em vigor), desactivar/reactivar
- [ ] Formulário de regra com data + hora de Luanda → `enforceFrom` com `+01:00`
- [ ] Relatório: totais, frescura dos dados com aviso, tabela "a suspender" com pesquisa
- [ ] Activar: modal com número **escrito** pelo utilizador e tratamento do `409`
- [ ] Voltar à simulação / desactivar: modal de confirmação com o impacto
- [ ] Importar CSV: instruções, upload, resultado e tabela de erros por linha
- [ ] Estudantes: filtros, pesquisa, badges, isentar (motivo obrigatório) / retirar isenção
- [ ] Histórico: tabela paginada, filtro por login, labels e cores
- [ ] Alerta persistente quando `blockedBySafetyLimit > 0`
- [ ] Datas sem hora mostradas em UTC; datas com hora em Africa/Luanda

- [ ] Histórico mostra o nome de quem fez a acção (`performedBy`)

**App de leitura de QR Code**
- [ ] `403` com `paceSuspended: true` mostrado de forma distinta do bloqueio manual, sem "até {data}"

**App do estudante**
- [ ] Banner com `GET /pace-compliance/me`: vermelho em `SUSPENDED`, laranja em `AT_RISK`, nada nos restantes casos
- [ ] Erro no pedido não bloqueia a app (banner simplesmente não aparece)

**Eventos**
- [ ] Confirmar que a mensagem `400` de suspensão por pace aparece por inteiro

**Testes sugeridos** (com a equipa de backend, em ambiente de testes)
- [ ] Criar regra → relatório → activar com número errado (vê-se o erro) → activar com o número certo
- [ ] Importar um CSV com uma coluna em falta e um CSV com um pace inválido (vê-se a lista de erros)
- [ ] Isentar um estudante suspenso → desaparece dos suspensos
- [ ] Ler o QR Code de um estudante suspenso por pace → mensagem correcta
- [ ] Ver um prazo `2026-11-06T00:00:00+01:00` num computador com outro fuso → continua a mostrar 06/11/2026 00:00
