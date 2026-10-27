# Guia frontend — Relatório de refeições recebidas (Admin)

Dois endpoints alimentam o relatório que o staff pede ("quem recebeu refeições entre X e Y"). A API devolve apenas os dados. O frontend gera os três ficheiros:

| Ficheiro | Endpoint |
|---|---|
| PDF (lista por estudante) | `GET /api/v1/reports/meals/recipients` |
| CSV de resumo (uma linha por estudante) | `GET /api/v1/reports/meals/recipients` (a mesma resposta) |
| CSV de detalhe (uma linha por refeição recebida) | `GET /api/v1/reports/meals/receptions` |

Os dois endpoints exigem sessão (cookie) com papel `STAFF` ou `ADMIN`.

> **Diferenças em relação ao relatório antigo (script Python sobre o Firebase):**
> - Não existem as colunas **2ª via**, **Pool** e **Fora do horário**. O sistema novo tem uma única via.
> - Há **5 tipos** de refeição: Pequeno-almoço, Lanche da manhã, Almoço, Lanche da tarde e Jantar.

---

## 1. Parâmetros (iguais nos dois endpoints)

| Parâmetro | Obrigatório | Exemplo | Notas |
|---|---|---|---|
| `from` | sim | `2026-08-01T00:00:00.000+01:00` | Início do período em ISO 8601. Envie o início do dia **com o fuso de Luanda (+01:00)**. |
| `to` | sim | `2026-09-30T23:59:59.999+01:00` | Fim do período (o último dia inclusive). Máximo de 366 dias. |
| `cursusId` | não | `21` | Por omissão é `21`. Filtra as refeições e define o cursus usado para o nível e a situação. |
| `type` | não | `LUNCH` | `BREAKFAST`, `MORNING_SNACK`, `LUNCH`, `AFTERNOON_SNACK`, `DINNER` |
| `login` | não | `temanuel` | **Só em `/receptions`.** Devolve apenas as refeições de um estudante. |

O período conta pela **data em que a refeição foi servida** (criada). Os erros possíveis são estes, todos com `400`:
- `from` ou `to` em falta ou inválidos;
- `from` posterior a `to`;
- período com mais de 366 dias.

**Seletor de período sugerido:** dois campos de data (de / até) com atalhos "Mês passado", "Últimos 2 meses" e "Este mês". Converta as datas assim: `from = <dia>T00:00:00.000+01:00` e `to = <dia>T23:59:59.999+01:00`.

---

## 2. `GET /reports/meals/recipients` — resumo por estudante

```jsonc
{
  "period": { "from": "2026-07-31T23:00:00.000Z", "to": "2026-09-30T22:59:59.999Z", "timezone": "Africa/Luanda" },
  "filters": { "cursusId": 21, "type": null },
  "generatedAt": "2026-10-19T09:43:00.000Z",
  "months": ["2026-08", "2026-09"],          // colunas de mês, já ordenadas (sempre todas, mesmo a zero)
  "mealTypes": ["BREAKFAST", "MORNING_SNACK", "LUNCH", "AFTERNOON_SNACK", "DINNER"], // colunas de tipo
  "intra": { "available": true, "message": null },
  "totals": {
    "students": 284,                         // cartão "Estudantes"
    "mealsServed": 154,                      // cartão "Refeições servidas" (nº de refeições criadas)
    "quantity": 11000,                       // cartão "Preparadas" (soma das quantidades)
    "receptions": 10249,                     // cartão "Total recebidas"
    "remaining": 751,                        // cartão "Sobraram" (preparadas − recebidas)
    "byType": { "BREAKFAST": 3100, "MORNING_SNACK": 0, "LUNCH": 4500, "AFTERNOON_SNACK": 2500, "DINNER": 149 },
    "byMonth": { "2026-08": 4790, "2026-09": 5459 }, // recebidas por mês
    "remainingByType": { "BREAKFAST": 120, "MORNING_SNACK": 0, "LUNCH": 400, "AFTERNOON_SNACK": 200, "DINNER": 31 },
    "remainingByMonth": { "2026-08": 380, "2026-09": 371 } // sobras por mês
  },
  "students": [
    {
      "position": 1,                         // coluna "Nº"
      "userId": "cm…",
      "intraId": 258717,
      "login": "adasilve",
      "displayName": "Adalberto Silvestre",  // "Nome completo"
      "email": "adasilve@student.42luanda.com",
      "role": "STUDENT",
      "level": 2.17,                         // null se a Intra não respondeu ou não está no cursus
      "situation": "ACTIVE",                 // ver tabela abaixo
      "byType": { "BREAKFAST": 4, "MORNING_SNACK": 0, "LUNCH": 5, "AFTERNOON_SNACK": 3, "DINNER": 0 },
      "byMonth": { "2026-08": 0, "2026-09": 12 },
      "total": 12,                           // coluna "Total"
      "firstReceivedAt": "2026-09-17T06:25:00.000Z",
      "lastReceivedAt": "2026-09-26T15:01:00.000Z"
    }
  ]
}
```

- `students` vem **já ordenado por nome** (ordem alfabética portuguesa) e numerado. Não reordene se quiser que o PDF e o CSV coincidam.
- Só aparecem pessoas que receberam **pelo menos uma** refeição no período.
- Não há paginação: a resposta traz a lista completa (centenas de linhas), pronta a exportar.

### Situação (`situation`)

| Valor | Etiqueta | Significado |
|---|---|---|
| `ACTIVE` | Ativo | Está no cursus na Intra. |
| `INACTIVE` | Inativo | Já saiu do cursus (por exemplo, black hole). |
| `NOT_IN_CURSUS` | Fora do cursus | Não tem o cursus indicado na Intra. |
| `STAFF` | Staff | Conta de staff. |
| `null` | — | A Intra não respondeu. |

O nível e a situação são lidos da Intra **com a sessão do staff**. Se essa leitura falhar, o relatório continua a ser devolvido e:
- `intra.available` vem `false`;
- `intra.message` traz o motivo;
- `level` e `situation` vêm `null`, exceto nas contas de staff.

Nesse caso, mostre um aviso discreto, por exemplo: *"Nível e situação indisponíveis — volte a entrar e gere de novo."*

### Etiquetas dos tipos

| `type` | Coluna (PDF) | Coluna (CSV) |
|---|---|---|
| `BREAKFAST` | Peq. almoço | Pequeno almoço |
| `MORNING_SNACK` | Lanche manhã | Lanche da manhã |
| `LUNCH` | Almoço | Almoço |
| `AFTERNOON_SNACK` | Lanche tarde | Lanche da tarde |
| `DINNER` | Jantar | Jantar |

Use `mealTypes` para gerar as colunas. Se o staff filtrar por `type`, só vem esse tipo. Para os meses, use `months` e formate-os como "Agosto", "Set." e assim por diante.

---

## 3. `GET /reports/meals/receptions` — detalhe

```jsonc
{
  "period": { … }, "filters": { "cursusId": 21, "type": null, "login": null },
  "generatedAt": "…",
  "total": 10249,
  "receptions": [
    {
      "id": "cm…",
      "mealId": "cm…",
      "mealName": "Pequeno almoço",          // coluna "Prato"
      "mealType": "BREAKFAST",               // coluna "Refeição" (use as etiquetas acima)
      "servedAt": "2026-08-01T06:59:00.000Z",
      "servedDate": "2026-08-01",            // já no fuso de Luanda
      "servedTime": "07:59",
      "receivedAt": "2026-08-01T07:03:00.000Z",
      "receivedDate": "2026-08-01",
      "receivedTime": "08:03",
      "userId": "cm…",
      "intraId": 170379,
      "login": "dcaliqui",
      "displayName": "Damásio Caliqui"
    }
  ]
}
```

- A lista vem ordenada pela data da refeição e depois pela hora a que foi recebida.
- As datas e horas `*Date`/`*Time` já estão em hora de Luanda: use-as diretamente, sem converter.
- A resposta pode ter milhares de linhas. Peça-a **só quando o staff clicar em "Exportar detalhe"**, não ao abrir a página.

---

## 4. Colunas dos ficheiros

**PDF** (A4 horizontal):
- **Cabeçalho:**
  - título "Relatório de Refeições Recebidas";
  - subtítulo "Estudantes do cursus {cursusId} · {período}";
  - "42 Luanda".
- **Cartões:** Estudantes (`students`), Refeições servidas (`mealsServed`), Preparadas (`quantity`), Total recebidas (`receptions`), **Sobraram** (`remaining`) e um cartão por mês (`byMonth`).
- **Sobras (opcional):** uma pequena tabela por tipo (`remainingByType`) e por mês (`remainingByMonth`). Cada refeição conta no mínimo 0 sobras, mesmo que tenham sido entregues mais do que as preparadas.
- **Tabela:** Nº · Login · Nome completo · Email · Situação · um tipo por coluna · um mês por coluna · **Total**.
- **Rodapé:** "42 Luanda · CheckCadete · Gerado em {generatedAt}" e "Página X de Y".

**CSV de resumo**: `refeicoes_cursus21_<de>_<ate>.csv`

```
Nº;Intra ID;Login;Nome completo;Email;Nível;Situação;Pequeno almoço;Lanche da manhã;Almoço;Lanche da tarde;Jantar;Agosto;Setembro;Total;Primeira refeição;Última refeição
```

**CSV de detalhe**: `refeicoes_cursus21_<de>_<ate>_detalhe.csv`

```
Data;Hora;Refeição;Prato;Hora recebida;Intra ID;Login;Nome completo
```

O `;` como separador e o BOM UTF-8 (`﻿` no início) fazem o ficheiro abrir corretamente no Excel em português, com acentos. Também deve:
- formatar as datas como `dd/mm/aaaa`;
- converter `firstReceivedAt` e `lastReceivedAt` para hora de Luanda (`Africa/Luanda`);
- pôr entre aspas os campos que tenham `;` ou `"`.

```ts
const toCsv = (rows: (string | number | null)[][]) =>
  '﻿' + rows.map((r) => r.map((v) => {
    const s = v == null ? '' : String(v);
    return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }).join(';')).join('\r\n');
```
