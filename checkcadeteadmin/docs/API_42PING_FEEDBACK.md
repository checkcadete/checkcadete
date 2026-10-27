# API do 42ping — avaliação de visitas

**Para:** equipa do `checkcadeteapi`
**Envolve:** `42ping` (site público) e `checkcadeteadmin` (painel)
**Estado hoje:** nada disto existe. O formulário do 42ping valida, guarda rascunho no
`localStorage` e termina num `setTimeout` de 900 ms sem enviar nada; o painel mostra dados de
exemplo.

---

## 1. O que se quer, em quatro passos

1. Uma organização visita o campus. Já está registada como
   `ManagedEventParticipant` do evento.
2. No fim da visita faz-se o **check-out** no painel. Isso gera um **link de uso único** e
   envia-o por e-mail ao representante.
3. O representante abre o link, cai no formulário do 42ping **já identificado** e responde.
   O link morre na submissão.
4. O painel lê as respostas no separador **42ping**, com análise e relatório.

O que falta implementar é o passo 2 (gerar e enviar), o 3 (validar e receber) e o 4 (ler).

---

## 2. O que já existe e não muda

Estes endpoints já estão implementados e o painel já os consome. Ficam aqui só para situar:

| Endpoint                                            | Serve para                      |
| --------------------------------------------------- | ------------------------------- |
| `GET /managed-events`                               | lista de eventos                |
| `GET /managed-events/:eventId/participants`         | quem participou                 |
| `POST /managed-events/:eventId/attendance/checkout` | registar a saída (o gatilho)    |
| `GET /managed-events/:eventId/invites/pdf`          | convites de participação em PDF |

> **Atenção, não confundir:** «convite» já é usado no backend para o **convite de
> participação** (o PDF com o QR Code, em `invites/`). O que este documento descreve é outra
> coisa — o **convite para avaliar**, enviado depois da visita. Sugere-se o prefixo
> `feedback-invite` para os manter separados.

---

## 3. Modelo de dados

### 3.1 Porque é que `ManagedEventParticipantReview` não serve

Já existe este modelo no schema:

```prisma
model ManagedEventParticipantReview {
  rating  Int
  comment String?
}
```

São dois campos. O formulário do 42ping tem **37**, incluindo dez notas separadas, quatro
listas de escolha múltipla e seis campos de texto livre. Meter isso em `rating` + `comment`
perderia tudo o que dá valor ao relatório — não dava para calcular NPS, nem médias por
critério, nem cruzar por sector.

Proposta: **deixar `ManagedEventParticipantReview` como está** (serve para uma avaliação
rápida de participante) e criar um modelo próprio para a avaliação institucional.

### 3.2 `VisitFeedbackInvite` — o link de uso único

| Campo            | Tipo        | Notas                                              |
| ---------------- | ----------- | -------------------------------------------------- |
| `id`             | `String`    | cuid                                               |
| `token`          | `String`    | **único**, 32 bytes aleatórios em hex (64 chars)   |
| `participantId`  | `String`    | FK para `ManagedEventParticipant`                  |
| `managedEventId` | `String`    | desnormalizado, para filtrar sem join              |
| `sentAt`         | `DateTime?` | quando o e-mail saiu                               |
| `expiresAt`      | `DateTime`  | sugestão: 30 dias                                  |
| `usedAt`         | `DateTime?` | preenchido na submissão — é isto que o torna único |
| `createdAt`      | `DateTime`  |                                                    |

Índices: `@@unique([token])`, `@@index([participantId])`, `@@index([managedEventId])`.

O token vai no URL do 42ping: `https://42ping.example/pt?convite=<token>`.

### 3.3 `VisitFeedback` — a resposta

Chaves e ligações:

| Campo            | Tipo       | Notas                                      |
| ---------------- | ---------- | ------------------------------------------ |
| `id`             | `String`   | cuid                                       |
| `inviteId`       | `String`   | **único** — uma resposta por convite       |
| `participantId`  | `String?`  | `SetNull` se o participante for removido   |
| `managedEventId` | `String?`  | idem, para o feedback sobreviver ao evento |
| `submittedAt`    | `DateTime` | `@default(now())`                          |

Os 37 campos do formulário, pela ordem das seis etapas:

**1 — Informações básicas**

| Campo                 | Tipo     | Obrigatório | Regras                            |
| --------------------- | -------- | ----------- | --------------------------------- |
| `nomeEmpresa`         | `String` | sim         | 2–120                             |
| `setor`               | `String` | sim         | um de **SETORES** (4.1)           |
| `nomeRepresentante`   | `String` | sim         | 2–120                             |
| `cargo`               | `String` | sim         | 2–120                             |
| `email`               | `String` | sim         | formato e-mail                    |
| `telefone`            | `String` | sim         | 6–20, dígitos, `+`, espaços e `-` |
| `dataVisita`          | `String` | sim         | `YYYY-MM-DD`, não futura          |
| `duracaoVisita`       | `String` | sim         | um de **DURACOES** (4.2)          |
| `numeroParticipantes` | `Int`    | sim         | 1–500                             |

**2 — Áreas de interesse**

| Campo                | Tipo       | Obrigatório | Regras                                 |
| -------------------- | ---------- | ----------- | -------------------------------------- |
| `areasInteresse`     | `String[]` | sim         | ≥1, valores de **AREAS_INTERESSE**     |
| `objectivosParceria` | `String[]` | sim         | ≥1, valores de **OBJECTIVOS_PARCERIA** |
| `perfilProcurado`    | `String`   | não         | até 1000                               |
| `nivelUrgencia`      | `String`   | sim         | um de **NIVEIS_URGENCIA**              |

**3 — Infraestrutura e ensino**

| Campo                 | Tipo     | Obrigatório | Regras                     |
| --------------------- | -------- | ----------- | -------------------------- |
| `notaInstalacoes`     | `Int`    | sim         | 1–5                        |
| `notaEquipamentos`    | `Int`    | sim         | 1–5                        |
| `notaAmbiente`        | `Int`    | sim         | 1–5                        |
| `notaMetodologia`     | `Int`    | sim         | 1–5                        |
| `notaOrganizacao`     | `Int`    | sim         | 1–5                        |
| `conheciaMetodologia` | `String` | sim         | `sim` \| `nao` \| `talvez` |
| `comentarioInfra`     | `String` | não         | até 1000                   |

**4 — Interação e equipa**

| Campo                  | Tipo     | Obrigatório | Regras   |
| ---------------------- | -------- | ----------- | -------- |
| `notaReceptividade`    | `Int`    | sim         | 1–5      |
| `notaApresentacao`     | `Int`    | sim         | 1–5      |
| `notaConhecimento`     | `Int`    | sim         | 1–5      |
| `notaProfissionalismo` | `Int`    | sim         | 1–5      |
| `notaAutonomia`        | `Int`    | sim         | 1–5      |
| `destaquePositivo`     | `String` | não         | até 1000 |

**5 — Interesse em parceria**

| Campo                 | Tipo       | Obrigatório | Regras                                  |
| --------------------- | ---------- | ----------- | --------------------------------------- |
| `interessadoParceria` | `String`   | sim         | `sim` \| `nao` \| `talvez`              |
| `tiposColaboracao`    | `String[]` | condicional | ≥1 **se** `interessadoParceria = "sim"` |
| `prazoInicio`         | `String`   | condicional | um de **PRAZOS**, idem                  |
| `numeroVagas`         | `Int?`     | não         | 0–999                                   |
| `aceitaSeguimento`    | `Boolean`  | sim         | `@default(false)`                       |
| `observacoesParceria` | `String`   | não         | até 1000                                |

**6 — Avaliação final**

| Campo                | Tipo      | Obrigatório | Regras                         |
| -------------------- | --------- | ----------- | ------------------------------ |
| `notaGeral`          | `Int`     | sim         | 1–5                            |
| `recomendacaoNps`    | `Int`     | sim         | **0–10** (atenção: escala NPS) |
| `pontosFortes`       | `String`  | não         | até 1000                       |
| `sugestoesMelhoria`  | `String`  | não         | até 1000                       |
| `autorizaDivulgacao` | `Boolean` | sim         | `@default(false)`              |

> **As condicionais da etapa 5 importam.** Se `interessadoParceria` for `nao` ou `talvez`,
> `tiposColaboracao` e `prazoInicio` vêm vazios e isso é válido. Uma validação que os exija
> sempre bloqueia metade das respostas legítimas.

---

## 4. Tabelas de valores

São os valores que o 42ping envia. Guardar a **chave**, nunca o rótulo — o formulário existe
em português e inglês e o rótulo muda com o idioma.

### 4.1 SETORES

`banca` · `telecom` · `energia` · `tecnologia` · `retalho` · `saude` · `educacao` ·
`publico` · `logistica` · `consultoria` · `startup` · `outro`

### 4.2 DURACOES

`menos1h` · `uma` · `duas` · `meioDia` · `diaInteiro`

### 4.3 AREAS_INTERESSE

`web` · `mobile` · `ciberseguranca` · `dados` · `cloud` · `redes` · `design` · `embebidos` ·
`blockchain` · `jogos` · `robotica` · `suporte`

### 4.4 OBJECTIVOS_PARCERIA

`recrutamento` · `estagios` · `projectos` · `formacao` · `patrocinio` · `mentoria` ·
`hackathons` · `visitas`

### 4.5 TIPOS_COLABORACAO

`contratacao` · `estagios` · `desafio` · `equipamento` · `bolsas` · `palestras` · `acordo`

### 4.6 PRAZOS

`imediato` · `curto` · `medio` · `longo` · `indefinido`

### 4.7 NIVEIS_URGENCIA

`exploratorio` · `esteAno` · `activa` · `urgente`

### 4.8 Resposta de três estados

`sim` · `nao` · `talvez`

---

## 5. Endpoints

Oito endpoints em três grupos. Os do grupo B são os únicos **públicos**; todos os outros
exigem sessão e `@Roles(ADMIN, STAFF)`.

### Grupo A — gerar e enviar o link (painel)

#### A1. `POST /managed-events/:eventId/participants/:participantId/feedback-invite`

Gera o link e envia-o por e-mail ao participante. Chamado pelo botão «Enviar convite de
avaliação» do painel, e também automaticamente no check-out (ver A4).

**Corpo:** vazio, ou `{ "reenviar": true }` para forçar novo envio.

**Devolve `201`:**

```json
{
  "id": "cm...",
  "participantId": "cm...",
  "email": "maria@unitel.ao",
  "sentAt": "2026-09-28T10:12:00.000Z",
  "expiresAt": "2026-10-28T10:12:00.000Z",
  "url": "https://42ping.example/pt?convite=a1b2c3..."
}
```

O `token` em bruto **não** deve aparecer noutras respostas além desta — é a credencial.

**Erros:**

| Código | Quando                                           |
| ------ | ------------------------------------------------ |
| `404`  | participante não existe ou não é deste evento    |
| `409`  | participante sem e-mail                          |
| `409`  | já existe convite por usar e `reenviar` não veio |
| `409`  | já respondeu (`usedAt` preenchido)               |

#### A2. `POST /managed-events/:eventId/feedback-invites`

Envia a todos de uma vez. Alvo por omissão: quem fez check-out, tem e-mail e ainda não
respondeu.

**Corpo opcional:** `{ "participantIds": ["cm...", "cm..."] }` para escolher a dedo.

**Devolve `200`:**

```json
{
  "enviados": 24,
  "ignorados": [
    { "participantId": "cm...", "nome": "João Sousa", "motivo": "sem email" },
    { "participantId": "cm...", "nome": "Ana Dias", "motivo": "ja respondeu" }
  ]
}
```

> **Não deve ser tudo-ou-nada.** Ao contrário da importação de participantes, aqui um e-mail
> que falha não pode impedir os outros de sair. Daí devolver a lista dos ignorados em vez de
> `400`.

#### A3. `GET /managed-events/:eventId/feedback-invites`

Estado dos convites do evento — é o que alimenta o ecrã «quem ainda não respondeu».

**Devolve `200`:**

```json
{
  "data": [
    {
      "participantId": "cm...",
      "nome": "Maria Silva",
      "email": "maria@unitel.ao",
      "instituicao": "UNITEL",
      "checkedOutAt": "2026-09-27T16:30:00.000Z",
      "sentAt": "2026-09-27T16:31:00.000Z",
      "expiresAt": "2026-10-27T16:31:00.000Z",
      "usedAt": null,
      "estado": "por_responder"
    }
  ],
  "resumo": { "total": 30, "enviados": 24, "respondidos": 11, "expirados": 2 }
}
```

`estado` ∈ `sem_email` | `por_enviar` | `por_responder` | `respondido` | `expirado`.

#### A4. Check-out passa a disparar o convite

`POST /managed-events/:eventId/attendance/checkout` já existe e não muda de assinatura. Pede-se
que, **depois** de gravar a saída, dispare A1 para aquele participante.

Duas condições: o envio não pode fazer o check-out falhar (se o e-mail rebentar, a saída fica
na mesma registada), e não deve bloquear a resposta — fila ou `void` com log serve.

Convém poder desligar: uma definição do evento ou uma variável de ambiente.

### Grupo B — usar o link (público, sem sessão)

Estes dois são chamados pelo browser do visitante, a partir do 42ping. **Não levam guard.** A
única credencial é o token do URL.

#### B1. `GET /visit-feedback/invites/:token`

Valida o link e devolve o que pré-preenche o formulário. O 42ping chama isto ao abrir a página
com `?convite=`.

**Devolve `200`:**

```json
{
  "valido": true,
  "evento": { "id": "cm...", "nome": "Visita UNITEL", "data": "2026-09-27" },
  "participante": {
    "nome": "Maria Silva",
    "email": "maria@unitel.ao",
    "instituicao": "UNITEL",
    "cargo": "Diretora de Inovação"
  },
  "expiresAt": "2026-10-27T16:31:00.000Z"
}
```

Mapeia para `nomeRepresentante`, `email`, `nomeEmpresa`, `cargo` e `dataVisita` no formulário.

**Erros:** `404` token inexistente · `410` já usado · `410` expirado.

> Distinguir `404` de `410` é útil: «este link já foi usado» e «este link não existe» pedem
> mensagens diferentes ao visitante.

#### B2. `POST /visit-feedback/invites/:token`

Recebe a avaliação. **Corpo:** os 37 campos da secção 3.3.

**Devolve `201`:** `{ "id": "cm...", "submittedAt": "..." }`

**Erros:** `404` / `410` como em B1 · `400` validação, com a lista de campos.

> **Tem de ser atómico.** Gravar a resposta e marcar `usedAt` na mesma transação. Se ficarem
> separados, uma falha a meio deixa o link vivo com a resposta já gravada — e a pessoa
> responde duas vezes.

> **Protecção contra abuso:** sendo público, convém limitar por IP (por exemplo 10 tentativas
> por hora) para não servir de oráculo a quem queira adivinhar tokens.

### Grupo C — ler o feedback (painel)

#### C1. `GET /visit-feedback`

Lista com paginação e filtros. É o que enche o separador 42ping.

**Query:** `page` · `perPage` (máx. 100) · `managedEventId` · `setor` · `interessadoParceria`
· `npsMin` · `npsMax` · `dataDe` · `dataAte` · `search` (empresa ou representante).

**Devolve `200`:** envelope igual ao de `managed-events`:

```json
{
  "data": [{ "id": "cm...", "...": "os 37 campos + evento e participante" }],
  "pagination": {
    "page": 1,
    "perPage": 20,
    "total": 57,
    "totalPages": 3,
    "hasNextPage": true,
    "hasPreviousPage": false
  }
}
```

#### C2. `GET /visit-feedback/:id`

Uma avaliação completa. `404` se não existir.

#### C3. `DELETE /visit-feedback/:id`

Apaga. Devolve `{ "message": "Avaliação eliminada com sucesso." }`.

#### C4. `GET /visit-feedback/summary`

Os números já calculados. **Query:** `managedEventId` opcional — sem ele, é o total da escola.

```json
{
  "total": 57,
  "nps": { "promotores": 34, "passivos": 15, "detratores": 8, "score": 45.6 },
  "medias": {
    "notaGeral": 4.3,
    "campus": {
      "notaInstalacoes": 4.5,
      "notaEquipamentos": 3.9,
      "notaAmbiente": 4.7,
      "notaMetodologia": 4.4,
      "notaOrganizacao": 4.2
    },
    "equipa": {
      "notaReceptividade": 4.8,
      "notaApresentacao": 4.4,
      "notaConhecimento": 4.6,
      "notaProfissionalismo": 4.7,
      "notaAutonomia": 4.5
    }
  },
  "porSetor": [{ "setor": "telecom", "total": 12, "notaGeral": 4.5, "nps": 58.3 }],
  "parceria": { "sim": 31, "talvez": 18, "nao": 8, "comSeguimento": 27 },
  "areasInteresse": [{ "chave": "dados", "total": 28 }],
  "objectivosParceria": [{ "chave": "estagios", "total": 33 }]
}
```

> **Porque é que isto é um endpoint e não conta do lado do painel:** hoje o painel agrega tudo
> no browser, e por isso a página de Análises chega a fazer mais de 200 pedidos. Com a lista
> paginada, contar no cliente passa a dar números errados assim que houver mais de uma página.
> A fórmula do NPS tem de ser a do servidor: promotores 9–10, passivos 7–8, detratores 0–6,
> `score = %promotores − %detratores`.

---

## 6. Regras transversais

**Autenticação.** Grupos A e C: `@UseGuards(JwtAuthGuard, RolesGuard)` na classe e
`@Roles(Role.ADMIN, Role.STAFF)` nos métodos. Grupo B sem guard nenhum — é público de
propósito.

> Convém o guard ficar **na classe**. Há no projecto um controlador com `@Roles` nos métodos
> mas sem `@UseGuards` na classe, e o efeito é as rotas ficarem abertas: o `@Roles` sozinho
> não protege nada.

**Validação.** O `ValidationPipe` global já corre com `whitelist: true` e
`forbidNonWhitelisted: true` — campos a mais dão `400`, o que é o desejado aqui.

**Guardar chaves, não rótulos.** O formulário é bilingue. `setor: "banca"`, nunca
`setor: "Banca e Seguros"`.

**CORS.** O `main.ts` autoriza hoje duas origens — `APP_FRONTEND_URL` e
`ADMIN_FRONTEND_URL`. O 42ping não é nenhuma delas, por isso o grupo B seria bloqueado pelo
browser. É preciso acrescentar uma terceira origem (por exemplo `PING_FRONTEND_URL`) à lista.

---

## 7. Checklist de aceitação

- [ ] Check-out gera e envia o convite; se o e-mail falhar, a saída fica registada na mesma.
- [ ] O mesmo link recusa a segunda submissão com `410`.
- [ ] Link expirado dá `410`, link inexistente dá `404`.
- [ ] `POST` da avaliação grava a resposta e marca `usedAt` na mesma transação.
- [ ] Resposta com `interessadoParceria: "nao"` e sem `tiposColaboracao` é aceite.
- [ ] `recomendacaoNps` aceita `0` e `10`; recusa `11`.
- [ ] Envio em massa devolve os ignorados em vez de falhar tudo.
- [ ] O `token` só aparece na resposta de A1.
- [ ] Os endpoints do grupo A e C respondem `401` sem sessão; os do B respondem sem ela.
- [ ] `summary` bate certo com a soma da lista completa.
