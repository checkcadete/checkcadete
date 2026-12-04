# CheckCadete 🚀

Solução Digital Integrada para Gestão de Presença, Refeições, Equipamentos e Serviços na **Escola 42 Luanda**.

<p align="center">
  <img src="checkcadeteapp/public/gif/checkcadete.gif" alt="CheckCadete — App dos Cadetes" width="45%" />
  &nbsp;
  <img src="checkcadeteadmin/public/gif/checkcadete.gif" alt="CheckCadete — Painel Administrativo" width="45%" />
</p>

<p align="center">
  <em>📱 App dos Cadetes</em> &nbsp;&nbsp;|&nbsp;&nbsp; <em>🛡️ Painel Administrativo</em>
</p>

---

## 🏗️ Estrutura do Monorepo

O repositório unifica os 3 projetos principais e toda a infraestrutura em serviços Docker conteinerizados:

```text
checkcadete/
├── checkcadeteapi/        # 🐘 Backend API (NestJS + Prisma + TypeScript)
│   ├── Dockerfile
│   ├── docker-entrypoint.sh
│   └── src/
├── checkcadeteadmin/      # 🛡️ Painel Administrativo / Staff (Next.js 16 + Tailwind CSS)
│   ├── Dockerfile
│   └── src/
├── checkcadeteapp/        # 📱 Aplicação Web / Mobile dos Cadetes (Next.js 16 + PWA)
│   ├── Dockerfile
│   └── src/
├── docker-compose.yml        # 🐳 Produção (Temps): todos os serviços
├── docker-compose.dev.yml    # 🔧 Desenvolvimento com hot reload
├── docker-compose.mobile.yml # 📱 Override para testar no telemóvel (ngrok)
├── Makefile               # ⚡ Automação de comandos (up, build, logs, db, etc.)
├── .env.example           # 📋 Modelo centralizado de variáveis de ambiente
└── backups/               # 💾 Diretório de dumps do PostgreSQL
```

---

## 🐳 Serviços Docker

Em produção (`docker-compose.yml`) só o app e o admin recebem tráfego, pelo
domínio configurado no Temps. A API, a base de dados, o Redis e o MinIO ficam
na rede interna do Docker; o browser chega à API e às imagens através do
app/admin (`/api/v1/*` e `/storage/*`).

| Serviço | Porta interna | Domínio | Descrição |
| :--- | :--- | :--- | :--- |
| **app** | `3001` | `checkcadete.42luanda.com` | Interface Web Next.js para os Cadetes |
| **admin** | `3002` | `admincheckcadete.42luanda.com` | Dashboard Next.js para Staff e Admin |
| **api** | `3000` | — | NestJS API REST, Swagger e Prisma ORM |
| **postgres** | `5432` | — | Banco de Dados PostgreSQL 16 Alpine |
| **redis** | `6379` | — | Cache e Filas Redis 7 Alpine |
| **minio** | `9000` | — | Armazenamento de Objetos S3-compatível |

Passo a passo do deploy em produção: [DEPLOY_TEMPS.md](DEPLOY_TEMPS.md).

---

## ⚡ Como Rodar em um Único Comando

### 1. Configurar Variáveis de Ambiente
Copie o arquivo de exemplo na raiz:
```bash
cp .env.example .env
```
*(Se estiver no Windows PowerShell: `Copy-Item .env.example .env`)*

Ajuste as chaves de segredo (`JWT_SECRET`, credenciais da Intra 42, etc.) no seu `.env`.

### 2. Iniciar Tudo
Para subir todos os serviços com migrações aplicadas automaticamente:

```bash
make up-build
```

Ou simplesmente:
```bash
make up
```

Para verificar o status:
```bash
make status
```

---

## 🛠️ Comandos do Makefile

Execute `make help` para ver todos os comandos disponíveis:

```bash
make up           # Sobe todos os serviços em background
make up-build     # Reconstrói as imagens Docker e inicia tudo
make down         # Para todos os containers
make restart      # Reinicia todos os serviços
make logs         # Exibe logs de todos os containers em tempo real
make logs s=api   # Exibe logs apenas da API (ou s=admin / s=app)
make status       # Lista o estado de cada serviço (docker compose ps)
make prod         # Deploy de produção completo na VPS

# Banco de dados e Prisma:
make db-shell       # Entra no terminal psql do PostgreSQL
make db-backup      # Cria um backup do banco de dados na pasta ./backups
make db-restore     # Restaura um backup (ex: make db-restore FILE=backups/dump.sql)
make prisma-deploy  # Aplica migrações pendentes do Prisma
make prisma-studio  # Inicia o Prisma Studio

# Shell dos containers:
make shell-api      # Terminal sh da API
make shell-admin    # Terminal sh do Admin
make shell-app      # Terminal sh do App
make shell-redis    # Console do Redis (redis-cli)
```

---

## 🌐 Deploy em VPS

Em uma VPS com Docker e Docker Compose instalados:

1. Clone o repositório na VPS:
   ```bash
   git clone <URL_DO_REPOSITORIO> checkcadete
   cd checkcadete
   ```
2. Crie e configure o `.env`:
   ```bash
   cp .env.example .env
   nano .env
   ```
3. Execute o comando de produção:
   ```bash
   make prod
   ```
4. Configure seu proxy reverso (Nginx, Traefik ou Caddy) apontando para as portas:
   - API: `http://localhost:3000`
   - App: `http://localhost:3001`
   - Admin: `http://localhost:3002`

---

## 🔒 Segurança e Dados

- Os volumes do PostgreSQL (`checkcadete-postgres-data`), Redis (`checkcadete-redis-data`) e MinIO (`checkcadete-minio-data`) são declarados com os mesmos nomes prévios, garantindo total persistência dos dados existentes.
- Os containers da API, Admin e App executam com usuários não-root do sistema (`nestjs` e `nextjs`), seguindo as melhores práticas de hardening para produção.
