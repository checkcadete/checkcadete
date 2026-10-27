# Guia frontend — Controlo de acesso do painel administrativo

## Conceitos

| Quem | Entra no painel? | Permissões |
|---|---|---|
| **Super admin** (login na variável `SUPER_ADMINS` da API) | Sim, mesmo que a conta na Intra seja de estudante | Tudo + gere os acessos dos outros |
| **ADMIN** | Sim | Tudo (acesso total) |
| **STAFF** | Sim | Só as áreas que o super admin der. Um staff novo começa **sem nenhuma** |
| **Estudante** | Não (recebe 403 no login do painel) | — |

- Na app dos estudantes nada muda. Um super admin que seja estudante continua a ver a app como estudante.
- As permissões são **por área**, com dois níveis: `VIEW` (ver) e `MANAGE` (gerir). `MANAGE` inclui `VIEW`.
- As permissões são lidas da BD a cada pedido. Retirar um acesso tem efeito imediato, sem esperar pelo fim da sessão.

### Áreas

| `area` | Nome | Níveis |
|---|---|---|
| `STUDENTS` | Estudantes | VIEW, MANAGE |
| `MEALS` | Refeições | VIEW, MANAGE |
| `EVENTS` | Eventos da Intra | VIEW, MANAGE |
| `MANAGED_EVENTS` | Eventos geridos | VIEW, MANAGE |
| `PACE` | Pace | VIEW, MANAGE |
| `PLAYSTATION` | PlayStation | VIEW, MANAGE |
| `WORKSTATIONS` | Postos (SGA) | VIEW, MANAGE |
| `VISIT_FEEDBACK` | Avaliações de visitas | VIEW, MANAGE |
| `REPORTS` | Relatórios | só VIEW |

Os nomes e as descrições exactas vêm de `GET /access/catalog`. Use esse endpoint em vez de os escrever no código.

---

## 1. Utilizador autenticado (`GET /auth/me` e `POST /auth/refresh`)

O `user` traz três campos novos:

```json
{
  "user": {
    "login": "jdoe",
    "role": "STAFF",
    "isSuperAdmin": false,
    "canAccessAdmin": true,
    "permissions": { "MEALS": "MANAGE", "REPORTS": "VIEW" }
  }
}
```

- `canAccessAdmin`: se for `false`, terminar a sessão no painel.
- `permissions`: as permissões **efectivas**. ADMIN e super admin trazem todas as áreas, e o estudante traz `{}`.
- `isSuperAdmin`: mostra o menu **"Controlo de acesso"**.

### Helpers sugeridos

```ts
type Level = 'VIEW' | 'MANAGE';

export const can = (user: AuthUser, area: string, level: Level = 'VIEW') => {
  const granted = user.permissions?.[area];
  return granted === 'MANAGE' || (granted === 'VIEW' && level === 'VIEW');
};
```

- **Menu:** mostrar cada item só se `can(user, AREA)`.
- **Botões de criar, editar e apagar:** mostrar só se `can(user, AREA, 'MANAGE')`.
- **Página sem acesso:** se o staff não tiver nenhuma permissão (`Object.keys(user.permissions).length === 0`), mostrar o ecrã "Ainda não tens acessos. Pede ao super admin." em vez de um painel vazio.
- Esconder no frontend serve só para a experiência de uso. A API valida sempre.

### Erros 403

Quando falta uma permissão, a API responde:

```json
{ "statusCode": 403, "message": "Não tens permissão para gerir \"Refeições\". Pede acesso ao super admin." }
```

Mostre o `message` num toast.

### O que cada permissão desbloqueia na API

Regra geral: nos endpoints de uma área, os **GET pedem `VIEW`** e os **POST, PUT, PATCH e DELETE pedem `MANAGE`**.

| Área | Endpoints | Excepções |
|---|---|---|
| `STUDENTS` | `PATCH /users/:id/block`, `PATCH /users/:id/unblock` (MANAGE) | As listas `GET /users/courses/...` são abertas, porque a app também as usa |
| `MEALS` | `POST`, `PATCH` e `DELETE /meals`, `POST /meals/:id/receptions` (MANAGE) | `GET /meals...` e `GET /meals/:id/receptions` são abertos (app) |
| `EVENTS` | `POST /events/:id/attendance/check-in` e `check-out` (MANAGE) | Os GET dos eventos são abertos (app) |
| `MANAGED_EVENTS` | `/managed-events/**` (participantes, convites, presenças, pedidos de avaliação) | Registar presenças pede MANAGE |
| `PACE` | `/pace-compliance/**` | `GET /pace-compliance/me` é aberto (app) |
| `PLAYSTATION` | `/playstation/admin/**` | `PATCH /playstation/admin/settings` é **só para ADMIN** e super admin |
| `WORKSTATIONS` | `/workstations/admin/**` e `/workstations/admin/reports/**` | — |
| `VISIT_FEEDBACK` | `/visit-feedback/**` | `POST /visit-feedback/sync` e `DELETE /visit-feedback/:id` pedem MANAGE |
| `REPORTS` | `/reports/**` (eventos e refeições) | — |

> **Note:** "Aberto" quer dizer qualquer utilizador autenticado, incluindo estudantes. No painel, use mesmo assim `can()` para mostrar ou esconder esses menus.

### Outros efeitos das permissões

- **Notificações do painel:** só as recebe quem tem acesso à área. Por exemplo, os tickets e os postos suspeitos vão só para quem tem `WORKSTATIONS`. As denúncias da PlayStation vão para quem tem `PLAYSTATION`, e o limite de segurança do Pace para quem tem `PACE`. O ecrã de preferências (`GET /notifications/settings`) também só lista esses tipos.
- **Atribuir tickets do SGA:** só se pode atribuir a quem tem `WORKSTATIONS` = `MANAGE`. Para os outros, a API devolve 400 com a mensagem "... não tem permissão para tratar tickets dos postos.".
- **Tempo real do SGA:** as notas internas e os eventos `suspect` do `GET /workstations/stream` só chegam a quem tem `WORKSTATIONS`.

### Migração

Na migração, cada conta STAFF que já existia recebeu tudo o que já podia fazer: `MANAGE` em todas as áreas, e `VIEW` em Avaliações de visitas e Relatórios. As contas STAFF criadas depois começam **sem permissões**, até o super admin as dar.

---

## 2. Ecrã "Controlo de acesso" (só super admin)

Todos os endpoints `/access/*` respondem **403** a quem não é super admin.

### `GET /access/catalog`

```json
{
  "success": true,
  "data": {
    "levels": ["VIEW", "MANAGE"],
    "areas": [
      { "area": "MEALS", "label": "Refeições", "view": "Ver ...", "manage": "Criar ...", "levels": ["VIEW", "MANAGE"] },
      { "area": "REPORTS", "label": "Relatórios", "view": "Ver ...", "manage": null, "levels": ["VIEW"] }
    ]
  }
}
```

Use `view` e `manage` como texto de ajuda (tooltip) em cada opção.

### `GET /access/staff?search=jo`

Lista as contas STAFF, as contas ADMIN e os super admins. `search` pesquisa no login e no nome.

```json
{
  "success": true,
  "data": [
    {
      "id": "…", "intraId": 123, "login": "jdoe", "displayName": "John Doe",
      "email": "…", "imageUrl": "…", "role": "STAFF", "lastLoginAt": "…",
      "isSuperAdmin": false,
      "canAccessAdmin": true,
      "editable": true,
      "permissions": { "MEALS": "MANAGE" },
      "storedPermissions": { "MEALS": "MANAGE" }
    }
  ]
}
```

- `permissions`: o que a pessoa consegue fazer neste momento.
- `storedPermissions`: o que está gravado. Para um ADMIN, são as permissões que volta a ter se for despromovido a STAFF.
- `editable: false` (super admin): mostrar a linha só para leitura, com o selo "Super admin".

### `GET /access/users/:login`

Devolve o mesmo objecto para um login. Responde **404** se a pessoa nunca entrou no sistema; nesse caso, mostrar "A pessoa tem de entrar no sistema pelo menos uma vez".

### `PUT /access/users/:login/permissions`

Envia a **lista completa**. As áreas que não constarem ficam sem acesso, e `[]` retira tudo.

```json
{ "permissions": [ { "area": "MEALS", "level": "MANAGE" }, { "area": "REPORTS", "level": "VIEW" } ] }
```

A resposta é `{ success, message, data }`, onde `data` é o utilizador actualizado. Se nada mudar, vem `message: "Sem alterações."`.

Erros:

| Código | Quando |
|---|---|
| 400 | Área repetida, `MANAGE` numa área só de leitura, o alvo é ADMIN (já tem tudo) ou o alvo é estudante |
| 403 | Alterar o próprio acesso ou o de outro super admin |
| 404 | Login não encontrado |

**UI sugerida:** uma linha por área, com três opções (`Sem acesso` / `Ver` / `Gerir`). Nas áreas com `levels: ["VIEW"]`, desactivar `Gerir`. Ter um botão "Guardar" que envia tudo de uma vez.

### `PATCH /access/users/:login/role`

```json
{ "role": "ADMIN" }
```

- `ADMIN` dá acesso total.
- `STAFF` volta às permissões gravadas.
- Só funciona em contas STAFF e ADMIN. Pedir confirmação antes de promover.

### `GET /access/audit?page=1&perPage=30&login=jdoe`

Histórico das alterações, da mais recente para a mais antiga. Com `login`, mostra só as alterações feitas por essa pessoa ou a essa pessoa.

```json
{
  "success": true,
  "data": [
    {
      "id": "…", "action": "PERMISSIONS_CHANGED",
      "actorLogin": "ateca", "targetLogin": "jdoe",
      "before": { "MEALS": "VIEW" }, "after": { "MEALS": "MANAGE", "REPORTS": "VIEW" },
      "createdAt": "…"
    },
    { "action": "ROLE_CHANGED", "before": { "role": "STAFF" }, "after": { "role": "ADMIN" } }
  ],
  "pagination": { "page": 1, "perPage": 30, "total": 2, "totalPages": 1, "hasNextPage": false, "hasPreviousPage": false }
}
```

Para mostrar o diff, compare `before` com `after` área a área. Por exemplo: "Refeições: Ver → Gerir", "Relatórios: — → Ver".

---

## 3. Login do painel

O login do painel continua em `GET /auth/admin/login`. O fluxo deixa entrar contas STAFF e ADMIN e os super admins. Os restantes vão para `/auth/error?error=forbidden&message=...`, como já acontecia.
