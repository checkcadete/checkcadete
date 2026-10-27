# ==============================================================================
# CHECKCADETE - MONOREPO MAKEFILE (PRODUÇÃO & DESENVOLVIMENTO)
# ==============================================================================

# Variáveis
DOCKER_COMPOSE ?= docker compose
POSTGRES_CONTAINER = checkcadete-postgres
API_CONTAINER = checkcadete-api
DB_USER ?= checkcadete_user
DB_NAME ?= checkcadete

# Cores para terminal
CYAN    := \033[0;36m
GREEN   := \033[0;32m
YELLOW  := \033[0;33m
RED     := \033[0;31m
BLUE    := \033[0;34m
BOLD    := \033[1m
NC      := \033[0m # Sem cor

.PHONY: help
help: ## Exibe este painel de ajuda com todos os comandos
	@echo ""
	@echo "$(BOLD)$(CYAN)╔══════════════════════════════════════════════════════════════╗$(NC)"
	@echo "$(BOLD)$(CYAN)║               CHECKCADETE - GESTÃO UNIFICADA                 ║$(NC)"
	@echo "$(BOLD)$(CYAN)╚══════════════════════════════════════════════════════════════╝$(NC)"
	@echo ""
	@echo "$(BOLD)Uso:$(NC) make $(YELLOW)<comando>$(NC)"
	@echo ""
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | \
		awk 'BEGIN {FS = ":.*?## "}; {printf "  $(GREEN)%-22s$(NC) %s\n", $$1, $$2}'
	@echo ""

# ==============================================================================
# COMANDOS PRINCIPAIS (RODAR TUDO EM UM ÚNICO COMANDO)
# ==============================================================================

.PHONY: up
up: ## Sobe todos os serviços em background (Postgres, Redis, MinIO, API, Admin, App)
	@echo "$(GREEN)🚀 Subindo todos os serviços do CheckCadete...$(NC)"
	$(DOCKER_COMPOSE) up -d
	@echo "$(GREEN)✅ Todos os serviços estão ativos!$(NC)"
	@$(MAKE) status

.PHONY: up-build
up-build: ## Compila imagens e sobe todos os serviços (recomendado após alterações de código)
	@echo "$(GREEN)📦 Compilando e iniciando todos os serviços...$(NC)"
	$(DOCKER_COMPOSE) up -d --build --remove-orphans
	@echo "$(GREEN)✅ Build e deploy concluídos com sucesso!$(NC)"
	@$(MAKE) status

.PHONY: down
down: ## Para e remove todos os containers em execução
	@echo "$(YELLOW)🛑 Parando todos os serviços...$(NC)"
	$(DOCKER_COMPOSE) down
	@echo "$(GREEN)✅ Todos os serviços foram parados.$(NC)"

.PHONY: restart
restart: ## Reinicia todos os containers
	@echo "$(YELLOW)🔄 Reiniciando serviços...$(NC)"
	$(DOCKER_COMPOSE) restart
	@echo "$(GREEN)✅ Serviços reiniciados.$(NC)"

.PHONY: build
build: ## Faz o build de todas as imagens Docker sem subir
	@echo "$(BLUE)🔨 Compilando imagens Docker (api, admin, app)...$(NC)"
	$(DOCKER_COMPOSE) build

.PHONY: status ps
status: ## Exibe o status de todos os containers
	@echo "$(CYAN)📊 Status dos containers:$(NC)"
	@$(DOCKER_COMPOSE) ps

ps: status

.PHONY: logs
logs: ## Exibe logs em tempo real (opcional: make logs s=api ou s=admin ou s=app)
	@if [ -z "$(s)" ]; then \
		$(DOCKER_COMPOSE) logs -f --tail=100; \
	else \
		$(DOCKER_COMPOSE) logs -f --tail=100 $(s); \
	fi

# ==============================================================================
# PRODUÇÃO / VPS
# ==============================================================================

.PHONY: prod
prod: ## Sobe todo o ambiente para produção (build otimizado + migrações)
	@echo "$(GREEN)🚀 Iniciando deploy de produção na VPS...$(NC)"
	$(DOCKER_COMPOSE) up -d --build --remove-orphans
	@echo "$(GREEN)⏳ Aguardando banco de dados e aplicando migrações...$(NC)"
	@$(MAKE) prisma-deploy
	@echo "$(GREEN)✨ CheckCadete rodando com sucesso em produção!$(NC)"
	@$(MAKE) status

.PHONY: prod-down
prod-down: down ## Desativa o ambiente de produção

# ==============================================================================
# BANCO DE DADOS & PRISMA
# ==============================================================================

.PHONY: db-shell
db-shell: ## Acessa o terminal psql dentro do container PostgreSQL
	@echo "$(CYAN)🐘 Conectando ao PostgreSQL...$(NC)"
	docker exec -it $(POSTGRES_CONTAINER) psql -U $(DB_USER) -d $(DB_NAME)

.PHONY: db-backup
db-backup: ## Cria um backup (.sql) do banco de dados na pasta ./backups
	@echo "$(GREEN)💾 Gerando backup do banco de dados...$(NC)"
	@mkdir -p backups
	docker exec -t $(POSTGRES_CONTAINER) pg_dump -U $(DB_USER) $(DB_NAME) > backups/backup_$$(date +%Y%m%d_%H%M%S).sql
	@echo "$(GREEN)✅ Backup salvo na pasta ./backups$(NC)"

.PHONY: db-restore
db-restore: ## Restaura um backup (ex: make db-restore FILE=backups/arquivo.sql)
	@if [ -z "$(FILE)" ]; then \
		echo "$(RED)❌ Informe o arquivo: make db-restore FILE=backups/arquivo.sql$(NC)"; \
		exit 1; \
	fi
	@echo "$(YELLOW)🔄 Restaurando banco a partir de $(FILE)...$(NC)"
	docker exec -i $(POSTGRES_CONTAINER) psql -U $(DB_USER) $(DB_NAME) < $(FILE)
	@echo "$(GREEN)✅ Backup restaurado!$(NC)"

.PHONY: prisma-deploy
prisma-deploy: ## Aplica migrações pendentes do Prisma em produção
	@echo "$(GREEN)🚀 Aplicando migrações do Prisma...$(NC)"
	$(DOCKER_COMPOSE) exec -T api npx prisma migrate deploy

.PHONY: prisma-studio
prisma-studio: ## Executa o Prisma Studio na API
	@echo "$(CYAN)🔍 Iniciando Prisma Studio...$(NC)"
	$(DOCKER_COMPOSE) exec api npx prisma studio

.PHONY: prisma-gen
prisma-gen: ## Regenera o client do Prisma dentro do container da API
	@echo "$(GREEN)🔧 Gerando Prisma Client...$(NC)"
	$(DOCKER_COMPOSE) exec api npx prisma generate

# ==============================================================================
# ACESSO SHELL AOS CONTAINERS
# ==============================================================================

.PHONY: shell-api
shell-api: ## Entra no terminal sh do container da API
	docker exec -it $(API_CONTAINER) sh

.PHONY: shell-admin
shell-admin: ## Entra no terminal sh do container do Admin
	docker exec -it checkcadete-admin sh

.PHONY: shell-app
shell-app: ## Entra no terminal sh do container do App
	docker exec -it checkcadete-app sh

.PHONY: shell-redis
shell-redis: ## Entra no console do Redis (redis-cli)
	docker exec -it checkcadete-redis redis-cli

# ==============================================================================
# MANUTENÇÃO & LIMPEZA
# ==============================================================================

.PHONY: clean
clean: ## Para os containers e limpa redes órfãs
	@echo "$(YELLOW)🧹 Limpando containers e redes...$(NC)"
	$(DOCKER_COMPOSE) down --remove-orphans
	@echo "$(GREEN)✅ Concluído.$(NC)"

.PHONY: prune
prune: ## Remove imagens antigas e recursos Docker não utilizados
	@echo "$(RED)⚠️  Removendo imagens e caches Docker suspensos...$(NC)"
	docker image prune -f
	@echo "$(GREEN)✅ Limpeza concluída.$(NC)"

.PHONY: reset-volumes
reset-volumes: ## APAGA OS VOLUMES E DADOS DO BANCO (CUIDADO!)
	@echo "$(RED)⚠️  ATENÇÃO: Isso vai remover os volumes do Postgres, Redis e MinIO!$(NC)"
	@read -p "Digite 'sim' para continuar: " confirm; \
	if [ "$$confirm" = "sim" ]; then \
		$(DOCKER_COMPOSE) down -v; \
		echo "$(GREEN)✅ Volumes removidos.$(NC)"; \
	else \
		echo "$(YELLOW)Operação cancelada.$(NC)"; \
	fi

.DEFAULT_GOAL := help
