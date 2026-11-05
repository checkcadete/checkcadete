# Teste Mobile com ngrok

Este guia explica como executar o CheckCadete localmente e aceder ao app ou ao admin através de HTTPS no telemóvel.

## Pré-requisitos

- Docker e Docker Compose instalados.
- ngrok instalado e autenticado.
- Um domínio estático reservado no dashboard do ngrok.
- Credenciais OAuth da aplicação na Intra 42.
- Telemóvel e computador com acesso à Internet.

Autentica o ngrok, se ainda não o fizeste:

```bash
ngrok config add-authtoken <O_TEU_TOKEN>
```

Neste guia será usado o domínio fictício:

```text
meu-checkcadete.ngrok-free.dev
```

Substitui-o pelo teu domínio real em todos os passos.

## 1. Criar o ambiente mobile

Na raiz do projecto:

```bash
cp .env.mobile.example .env.mobile
```

O ficheiro `.env.mobile` é ignorado pelo Git. Nunca coloques segredos neste guia ou em ficheiros `.example`.

## 2. Configurar as URLs públicas

No `.env.mobile`, define o mesmo domínio para o app e para o admin:

```dotenv
APP_FRONTEND_URL=https://meu-checkcadete.ngrok-free.dev
ADMIN_FRONTEND_URL=https://meu-checkcadete.ngrok-free.dev
INTRA_REDIRECT_URI=https://meu-checkcadete.ngrok-free.dev/api/v1/auth/intra/callback
COOKIE_DOMAIN=
COOKIE_SECURE=true
```

O domínio é o mesmo porque o túnel será apontado para uma porta de cada vez. O override mobile deixa o cookie limitado ao host do túnel.

## 3. Preencher os segredos obrigatórios

Preenche no `.env.mobile` os valores obrigatórios do ambiente local:

```dotenv
JWT_SECRET=<SEGREDO_JWT>
JWT_REFRESH_SECRET=<SEGREDO_REFRESH>
INTRA_TOKEN_ENCRYPTION_KEY=<CHAVE_DE_32_BYTES>
KEY_CRYPTO_QR_CODE=<CHAVE_DO_QR>
INTRA_CLIENT_ID=<CLIENT_ID_DA_INTRA>
INTRA_CLIENT_SECRET=<CLIENT_SECRET_DA_INTRA>
SUPER_ADMINS=<LOGINS_SEPARADOS_POR_VIRGULA>
```

Mantém também as credenciais de PostgreSQL e MinIO preenchidas conforme o teu ambiente. Não reutilizes credenciais que tenham sido expostas publicamente; gera novas chaves quando necessário.

## 4. Configurar o callback da Intra

Na aplicação OAuth da Intra 42, regista exactamente esta Redirect URI:

```text
https://meu-checkcadete.ngrok-free.dev/api/v1/auth/intra/callback
```

A URL tem de coincidir exactamente, incluindo `https`, domínio e caminho.

## 5. Iniciar a stack

Executa na raiz do projecto:

```bash
docker compose \
  -f docker-compose.yml \
  -f docker-compose.mobile.yml \
  --env-file .env.mobile \
  up -d --build
```

O `--build` é necessário quando alteras URLs `NEXT_PUBLIC_*`, porque estas entram no build dos frontends.

Confirma o estado dos serviços:

```bash
docker compose \
  -f docker-compose.yml \
  -f docker-compose.mobile.yml \
  --env-file .env.mobile \
  ps
```

Consulta os logs se algum serviço não estiver `running` ou `healthy`:

```bash
docker compose \
  -f docker-compose.yml \
  -f docker-compose.mobile.yml \
  --env-file .env.mobile \
  logs -f api app admin
```

## 6. Testar o app no telemóvel

Mantém a stack Docker a correr e inicia o túnel para a porta do app:

```bash
ngrok http \
  --url=meu-checkcadete.ngrok-free.dev \
  http://127.0.0.1:3001
```

No telemóvel, abre:

```text
https://meu-checkcadete.ngrok-free.dev
```

Testa especialmente:

- Login pela Intra.
- Leitura de QR Code pela câmara.
- Service worker e instalação como PWA.
- Notificações push, se estiverem configuradas.
- Upload e visualização de imagens.

## 7. Testar o admin

Um domínio estático do ngrok só pode apontar para uma porta de cada vez. Termina o túnel do app com `Ctrl+C` e inicia-o para o admin:

```bash
ngrok http \
  --url=meu-checkcadete.ngrok-free.dev \
  http://127.0.0.1:3002
```

Abre novamente o mesmo endereço no telemóvel:

```text
https://meu-checkcadete.ngrok-free.dev
```

Não é necessário fazer novo build ao trocar o túnel entre as portas `3001` e `3002`.

## 8. Parar o ambiente

Para parar os contentores sem apagar os volumes:

```bash
docker compose \
  -f docker-compose.yml \
  -f docker-compose.mobile.yml \
  --env-file .env.mobile \
  down
```

Para parar e remover também os volumes locais, incluindo a base de dados:

```bash
docker compose \
  -f docker-compose.yml \
  -f docker-compose.mobile.yml \
  --env-file .env.mobile \
  down -v
```

Usa `down -v` apenas quando quiseres apagar os dados locais.

## Problemas comuns

### O callback da Intra falha

Confirma que a Redirect URI registada na Intra é exactamente:

```text
https://meu-checkcadete.ngrok-free.dev/api/v1/auth/intra/callback
```

Confirma também que `INTRA_REDIRECT_URI` no `.env.mobile` usa o mesmo valor e que a stack foi reconstruída depois da alteração.

### O browser mostra erro de cookie ou sessão

Confirma estas variáveis:

```dotenv
COOKIE_DOMAIN=
COOKIE_SECURE=true
```

Depois recria os contentores:

```bash
docker compose \
  -f docker-compose.yml \
  -f docker-compose.mobile.yml \
  --env-file .env.mobile \
  up -d --build
```

### O app não consegue chamar a API

O app usa o proxy `/api/v1` no próprio domínio do túnel. Confirma que:

- O túnel aponta para `127.0.0.1:3001` quando estás a testar o app.
- O contentor `api` está activo.
- O build foi feito depois de alterar as URLs.

### A câmara ou o service worker não funcionam

Usa sempre o endereço `https://...ngrok-free.dev`, e não `http://localhost`. O telemóvel também precisa de permissões de câmara para o browser.

### O ngrok não aceita o domínio

Confirma que o domínio está reservado na conta autenticada e que o comando usa exactamente o domínio atribuído.

## Verificação de segurança

Antes de partilhar o endereço do túnel:

- Não comites `.env`, `.env.mobile` ou tokens do ngrok.
- Não coloques segredos em documentação.
- Usa chaves de teste diferentes das de produção.
- Desliga o túnel quando terminares.
- Roda qualquer credencial que tenha sido exposta.
