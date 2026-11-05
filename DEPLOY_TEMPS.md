# Deploy do CheckCadete no Temps

Guia para pôr a nova versão do CheckCadete em produção no **Temps**, na máquina da
42 Luanda, e fazer a transição a partir da versão antiga (que está no Coolify).

| | |
| :--- | :--- |
| **Ficheiro de deploy** | `docker-compose.yml` (raiz do repositório) |
| **App dos cadetes** | `https://checkcadete.42luanda.com` |
| **Painel de administração** | `https://admincheckcadete.42luanda.com` |
| **Redirect URI na Intra** | `https://checkcadete.42luanda.com/api/v1/auth/intra/callback` |

---

## Índice

1. [Arquitectura](#1-arquitectura)
2. [Configurar o projecto no Temps](#2-configurar-o-projecto-no-temps)
3. [Variáveis de ambiente](#3-variáveis-de-ambiente)
4. [Intra 42 (OAuth)](#4-intra-42-oauth)
5. [Dados da versão antiga](#5-dados-da-versão-antiga)
6. [Mudança do DNS](#6-mudança-do-dns)
7. [Testes depois da mudança](#7-testes-depois-da-mudança)
8. [Depois de estar estável](#8-depois-de-estar-estável)
9. [Problemas conhecidos](#9-problemas-conhecidos)

---

## 1. Arquitectura

Só o **app** e o **admin** recebem tráfego da internet. A API, a base de dados, o
Redis e o MinIO ficam na rede interna do Docker: o browser chega à API e às
imagens através do app/admin, que reencaminham os pedidos.

```
Internet (HTTPS 443)
        │
   Proxy do Temps
        ├── checkcadete.42luanda.com       ──►  app   :3001 ─┐
        └── admincheckcadete.42luanda.com  ──►  admin :3002 ─┤
                                                             │  /api/v1/*  ──►  api   :3000
                                                             │  /storage/* ──►  minio :9000
                                                             │
                                               api ──► postgres :5432, redis :6379, minio :9000
```

| Serviço | Porta interna | Domínio | Descrição |
| :--- | :--- | :--- | :--- |
| `app` | 3001 | `checkcadete.42luanda.com` | Aplicação dos cadetes (Next.js) |
| `admin` | 3002 | `admincheckcadete.42luanda.com` | Painel de staff e administração (Next.js) |
| `api` | 3000 | — | API NestJS + Prisma (aplica as migrações ao arrancar) |
| `postgres` | 5432 | — | Base de dados |
| `redis` | 6379 | — | Cache e filas |
| `minio` | 9000 | — | Imagens e anexos |

A sessão é partilhada entre o app e o admin através de cookies no domínio
`.42luanda.com`. Por isso os dois têm de ser subdomínios de `42luanda.com`.

---

## 2. Configurar o projecto no Temps

1. Criar o projecto a partir do repositório da organização da 42 Luanda.
2. Escolher o deploy por **Docker Compose** com o ficheiro **`docker-compose.yml`**.
3. Ligar os domínios aos serviços:

   | Domínio | Serviço | Porta |
   | :--- | :--- | :--- |
   | `checkcadete.42luanda.com` | `app` | `3001` |
   | `admincheckcadete.42luanda.com` | `admin` | `3002` |

4. **Não** ligar domínio à `api`, ao `postgres`, ao `redis` nem ao `minio`.
5. Definir as variáveis de ambiente da [secção 3](#3-variáveis-de-ambiente)
   **antes** do primeiro deploy.

> As variáveis `NEXT_PUBLIC_*` e as URLs dos frontends entram no build. Se
> alguma mudar depois, é preciso fazer um novo deploy (rebuild), não basta
> reiniciar.

---

## 3. Variáveis de ambiente

### 3.1 Obrigatórias

Sem estas, o deploy falha ou a API não arranca.

| Variável | Como obter |
| :--- | :--- |
| `DB_USER` | Ex.: `checkcadete` |
| `DB_PASSWORD` | Senha forte, só para produção |
| `DB_NAME` | Ex.: `checkcadete` |
| `MINIO_ACCESS_KEY` | Ex.: `checkcadete` |
| `MINIO_SECRET_KEY` | Senha forte (mínimo 8 caracteres) |
| `JWT_SECRET` | `openssl rand -hex 32` |
| `JWT_REFRESH_SECRET` | `openssl rand -hex 32` (**diferente** do `JWT_SECRET`) |
| `INTRA_TOKEN_ENCRYPTION_KEY` | `openssl rand -hex 32` |
| `INTRA_CLIENT_ID` | App da Intra onde está registada a Redirect URI |
| `INTRA_CLIENT_SECRET` | Mesma app da Intra |
| `KEY_CRYPTO_QR_CODE` | Ver [3.2](#32-chaves-dos-qr-codes) |

### 3.2 Chaves dos QR Codes

| Variável | Para que serve |
| :--- | :--- |
| `KEY_CRYPTO_QR_CODE` | Chave da API para cifrar e decifrar os QR Codes dos estudantes (`cc42user…`). |

> **Importante:** tem de ter **o mesmo valor da versão antiga**. Com outra
> chave, os QR Codes que os estudantes já têm deixam de ser reconhecidos e todas
> as leituras dão "QR Code inválido".
>
> A chave existe **só na API**. O admin envia o texto lido pelo scanner à API
> (que o decifra e valida) e pede-lhe o QR Code já cifrado; nunca a recebe.
> Não definir nenhuma chave `NEXT_PUBLIC_*` para os QR Codes: entraria no bundle
> público e qualquer pessoa poderia fabricar credenciais.

### 3.3 Recomendadas

| Variável | Notas |
| :--- | :--- |
| `SUPER_ADMINS` | Logins da Intra com acesso total ao admin, separados por vírgula (ex.: `ateca`). Garante o acesso ao painel logo no primeiro login. |
| `VAPID_PUBLIC_KEY` | Notificações push. Gerar o par com `npx web-push generate-vapid-keys`. |
| `VAPID_PRIVATE_KEY` | Do mesmo par. A chave privada tem 43 caracteres. |
| `VAPID_SUBJECT` | Ex.: `mailto:suporte@42luanda.com` |

Sem as chaves VAPID a aplicação funciona, mas as notificações push ficam desligadas.

### 3.4 Integrações (só se estiverem em uso)

| Variável | Valor por omissão |
| :--- | :--- |
| `PING_API_URL`, `PING_SYNC_SECRET` | vazio |
| `PACE_WEBHOOK_SECRET`, `FREEZE_WEBHOOK_SECRET` | vazio |
| `PACE_CAMPUS_ID` / `WS_CAMPUS_ID` | `68` |
| `PACE_CAMPUS_NAME` | `42 Luanda` |
| `PACE_SUSPENSION_TOLERANCE` | `5` |
| `WS_LOCATIONS_SYNC_ENABLED` | `true` |

### 3.5 Não definir

Os valores por omissão do `docker-compose.yml` já são os certos para produção.
Defini-las mal parte o login.

| Variável | Valor por omissão |
| :--- | :--- |
| `APP_FRONTEND_URL` | `https://checkcadete.42luanda.com` |
| `ADMIN_FRONTEND_URL` | `https://admincheckcadete.42luanda.com` |
| `INTRA_REDIRECT_URI` | `https://checkcadete.42luanda.com/api/v1/auth/intra/callback` |
| `COOKIE_DOMAIN` | `.42luanda.com` |
| `COOKIE_SECURE` | `true` |

Se for mesmo preciso defini-las: URLs **sem barra no fim** e `COOKIE_DOMAIN`
nunca vazio.

---

## 4. Intra 42 (OAuth)

Na aplicação da Intra (profile.intra.42.fr → *OAuth applications* → *Edit*),
registar **uma única** Redirect URI:

```
https://checkcadete.42luanda.com/api/v1/auth/intra/callback
```

O admin **não** precisa de URI própria. O fluxo do login no admin:

1. O admin inicia o login em `admincheckcadete.42luanda.com/api/v1/auth/admin/login`.
   A API guarda um `state` assinado com a intenção "admin" num cookie de
   `.42luanda.com`.
2. A Intra devolve **sempre** para a URI registada, no domínio do app.
3. A API lê o `state`, cria a sessão (cookies em `.42luanda.com`) e redirecciona
   para `admincheckcadete.42luanda.com/auth/callback`.

O segundo redireccionamento é feito pela API, não pela Intra, por isso não
precisa de estar registado.

---

## 5. Dados da versão antiga

A base de dados nova começa **vazia**. Decidir antes da mudança do DNS:

- **Começar do zero:** cada utilizador é criado no primeiro login pela Intra.
  Refeições, presenças e bloqueios da versão antiga não passam.
- **Migrar dados:** é preciso um script de migração, porque o esquema da base de
  dados mudou. Tem de estar pronto e testado antes da mudança.

---

## 6. Mudança do DNS

Feita pela equipa técnica quando o projecto estiver configurado no Temps.

| Registo | Tipo | Valor |
| :--- | :--- | :--- |
| `checkcadete.42luanda.com` | A | IP da máquina do Temps |
| `admincheckcadete.42luanda.com` | A | IP da máquina do Temps |

- Na máquina, as portas **80** (validação do Let's Encrypt) e **443** (HTTPS)
  têm de estar abertas.
- Os certificados HTTPS só são emitidos **depois** de o DNS apontar para a máquina
  nova. Nos primeiros minutos pode aparecer um aviso de certificado.
- A partir da mudança, a versão antiga (Coolify) deixa de receber utilizadores.
  Fazer a mudança fora do horário das refeições.

---

## 7. Testes depois da mudança

- [ ] Logs da API no Temps: as migrações do Prisma foram aplicadas e a API arrancou.
- [ ] Logs da API sem o erro `Chaves VAPID inválidas`.
- [ ] Login no **app** com uma conta de estudante.
- [ ] Login no **admin** com uma conta STAFF ou de `SUPER_ADMINS`.
- [ ] Um estudante a tentar entrar no admin vê a página de acesso negado.
- [ ] **Refeições:** ler o QR de um estudante → "Refeição entregue"; ler o mesmo
      QR outra vez → "Já recebeu esta refeição".
- [ ] **Eventos da Intra:** Entrada e Saída; Entrada repetida → "Já fez check-in".
- [ ] **Eventos geridos:** Entrada e Saída com a credencial do participante.
- [ ] Imagem de uma refeição aparece (MinIO através de `/storage`).
- [ ] No telemóvel: a câmara abre em ecrã inteiro e ouve-se o bip ao ler.
- [ ] Notificações push (se as chaves VAPID estiverem definidas).

---

## 8. Depois de estar estável

- **Redirect URI de testes:** se a URI do ngrok foi adicionada à mesma app da
  Intra usada em produção, removê-la.
- **Backups:** configurar cópias regulares dos volumes `postgres_data` e
  `minio_data` (no Temps, ou com `make db-backup` na máquina).
- **Swagger:** em produção a documentação da API fica pública em
  `https://checkcadete.42luanda.com/api/v1/docs`. Decidir se deve ficar
  desligada ou protegida.

---

## 9. Problemas conhecidos

| Sintoma | Causa provável | Solução |
| :--- | :--- | :--- |
| `invalid redirect_uri` na Intra | A URI registada não é exactamente igual | Confirmar `https`, sem barra no fim, sem espaços |
| `Estado OAuth inválido ou expirado.` | O cookie `oauth_state` não chegou ao callback | `COOKIE_DOMAIN` tem de ser `.42luanda.com` e o acesso tem de ser por `https` |
| Login feito, mas volta sem sessão | Cookies `Secure` em `http`, ou domínio errado | Usar sempre `https`; não alterar `COOKIE_DOMAIN`/`COOKIE_SECURE` |
| Admin redirecciona para `?error=forbidden` | A conta não é STAFF/ADMIN | Acrescentar o login a `SUPER_ADMINS` |
| Todas as leituras dão "QR Code inválido" | `KEY_CRYPTO_QR_CODE` diferente da antiga | Definir a chave antiga no `.env` da API e reiniciar a API |
| "Câmara indisponível" no telemóvel | Página aberta sem HTTPS, ou permissão negada | Abrir por `https`; autorizar a câmara nas definições do browser |
| `Chaves VAPID inválidas` nos logs | Par VAPID incompleto ou gerado de outra forma | Gerar um par novo com `npx web-push generate-vapid-keys` |
| Erro de certificado logo após a mudança | O Let's Encrypt ainda não emitiu | Esperar alguns minutos; confirmar portas 80/443 abertas |
