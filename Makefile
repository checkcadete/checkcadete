# ==============================================================================
# CHECKCADETE - MONOREPO MAKEFILE (PRODUÇÃO & DESENVOLVIMENTO)
# ==============================================================================

# Variáveis
DOCKER_COMPOSE ?= docker compose
POSTGRES_CONTAINER = checkcadete-postgres
API_CONTAINER = checkcadete-api
DB_USER ?= checkcadete_user
DB_NAME ?= checkcadete

.PHONY: help
help: ## Exibe este painel de ajuda com todos os comandos
	@echo ""
	@echo "=============================================================="
	@echo "                   CHECKCADETE - GESTÃO UNIFICADA             "
	@echo "=============================================================="
	@echo ""
	@echo "Uso: make <comando>"
	@echo ""
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | \
		awk 'BEGIN {FS = ":.*?## "}; {printf "  %-22s %s\n", $$1, $$2}'
	@echo ""

# ==============================================================================
# COMANDOS PRINCIPAIS (RODAR TUDO EM UM ÚNICO COMANDO - PRODUÇÃO)
# ==============================================================================

.PHONY: up
up: ## Sobe todos os serviços de produção em background
	@echo "Subindo todos os serviços do CheckCadete..."
	$(DOCKER_COMPOSE) up -d
	@echo "Todos os serviços estão activos!"
	@$(MAKE) status

.PHONY: up-build
up-build: ## Compila imagens e sobe todos os serviços de produção
	@echo "Compilando e iniciando todos os serviços..."
	$(DOCKER_COMPOSE) up -d --build --remove-orphans
	@echo "Build e deploy concluídos com sucesso!"
	@$(MAKE) status

.PHONY: down
down: ## Para e remove todos os containers em execução (produção)
	@echo "Parando todos os serviços..."
	$(DOCKER_COMPOSE) down
	@echo "Todos os serviços foram parados."

# ==============================================================================
# AMBIENTE DE DESENVOLVIMENTO (docker-compose.dev.yml)
# ==============================================================================

.PHONY: dev-up
dev-up: ## Sobe o ambiente de desenvolvimento em background
	@echo "Subindo o ambiente de desenvolvimento..."
	$(DOCKER_COMPOSE) -f docker-compose.dev.yml up -d
	@echo "Ambiente de desenvolvimento activo!"
	@$(MAKE) dev-status

.PHONY: dev-up-build
dev-up-build: ## Compila e sobe o ambiente de desenvolvimento com build
	@echo "Compilando e iniciando o ambiente de desenvolvimento..."
	$(DOCKER_COMPOSE) -f docker-compose.dev.yml up -d --build --remove-orphans
	@echo "Desenvolvimento pronto!"
	@$(MAKE) dev-status

.PHONY: dev-down
dev-down: ## Para e remove os containers de desenvolvimento
	@echo "Parando o ambiente de desenvolvimento..."
	$(DOCKER_COMPOSE) -f docker-compose.dev.yml down
	@echo "Ambiente de desenvolvimento parado."

.PHONY: dev-logs
dev-logs: ## Exibe logs do ambiente de desenvolvimento (opcional: make dev-logs s=api)
	@if [ -z "$(s)" ]; then \
		$(DOCKER_COMPOSE) -f docker-compose.dev.yml logs -f --tail=100; \
	else \
		$(DOCKER_COMPOSE) -f docker-compose.dev.yml logs -f --tail=100 $(s); \
	fi

.PHONY: dev-status
dev-status: ## Exibe o status dos containers de desenvolvimento
	@echo "Status dos containers de desenvolvimento:"
	@$(DOCKER_COMPOSE) -f docker-compose.dev.yml ps

.PHONY: dev-prisma-generate
dev-prisma-generate: ## Gera o Prisma Client dentro do contentor (Ex: make prisma-generate s=api)
	@echo "Gerando o Prisma Client..."
	@if [ -z "$(s)" ]; then \
		$(DOCKER_COMPOSE) -f docker-compose.dev.yml exec api npx prisma generate; \
	else \
		$(DOCKER_COMPOSE) -f docker-compose.dev.yml exec $(s) npx prisma generate; \
	fi

.PHONY: dev-prisma-migrate
dev-prisma-migrate: ## Aplica as migrações da base de dados (Ex: make prisma-migrate s=api)
	@echo "Aplicando migrações do Prisma..."
	@if [ -z "$(s)" ]; then \
		$(DOCKER_COMPOSE) -f docker-compose.dev.yml exec api npx prisma migrate dev; \
	else \
		$(DOCKER_COMPOSE) -f docker-compose.dev.yml exec $(s) npx prisma migrate dev; \
	fi

# ==============================================================================
# PRODUÇÃO / VPS
# ==============================================================================

.PHONY: prod
prod: ## Sobe todo o ambiente para produção (build optimizado + migrações)
	@echo "Iniciando deploy de produção na VPS..."
	$(DOCKER_COMPOSE) up -d --build --remove-orphans
	@echo "Aguardando banco de dados e aplicando migrações..."
	@$(MAKE) prisma-deploy
	@echo "CheckCadete rodando com sucesso em produção!"
	@$(MAKE) status

.PHONY: prod-down
prod-down: down ## Desactiva o ambiente de produção

# ==============================================================================
# BANCO DE DADOS & PRISMA
# ==============================================================================

.PHONY: db-shell
db-shell: ## Acessa o terminal psql dentro do container PostgreSQL
	@echo "Conectando ao PostgreSQL..."
	docker exec -it $(POSTGRES_CONTAINER) psql -U $(DB_USER) -d $(DB_NAME)

.PHONY: db-backup
db-backup: ## Cria um backup (.sql) do banco de dados na pasta ./backups
	@echo "Gerando backup do banco de dados..."
	@mkdir -p backups
	docker exec -t $(POSTGRES_CONTAINER) pg_dump -U $(DB_USER) $(DB_NAME) > backups/backup_$$(date +%Y%m%d_%H%M%S).sql
	@echo "Backup salvo na pasta ./backups"

.PHONY: db-restore
db-restore: ## Restaura um backup (ex: make db-restore FILE=backups/arquivo.sql)
	@if [ -z "$(FILE)" ]; then \
		echo "Informe o arquivo: make db-restore FILE=backups/arquivo.sql"; \
		exit 1; \
	fi
	@echo "Restaurando banco a partir de $(FILE)..."
	docker exec -i $(POSTGRES_CONTAINER) psql -U $(DB_USER) $(DB_NAME) < $(FILE)
	@echo "Backup restaurado!"

.PHONY: prisma-deploy
prisma-deploy: ## Aplica migrações pendentes do Prisma em produção
	@echo "Aplicando migrações do Prisma..."
	$(DOCKER_COMPOSE) exec -T api npx prisma migrate deploy

.PHONY: prisma-studio
prisma-studio: ## Executa o Prisma Studio na API
	@echo "Iniciando Prisma Studio..."
	$(DOCKER_COMPOSE) exec api npx prisma studio --browser none

.PHONY: prisma-gen
prisma-gen: ## Regenera o client do Prisma dentro do container da API
	@echo "Gerando Prisma Client..."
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
	@echo "Limpando containers e redes..."
	$(DOCKER_COMPOSE) down --remove-orphans
	@echo "Concluído."

.PHONY: prune
prune: ## Remove imagens antigas e recursos Docker não utilizados
	@echo "Removendo imagens e caches Docker suspensos..."
	docker image prune -f
	@echo "Limpeza concluída."

.PHONY: reset-volumes
reset-volumes: ## APAGA OS VOLUMES E DADOS DO BANCO (CUIDADO!)
	@echo "ATENÇÃO: Isso vai remover os volumes do Postgres, Redis e MinIO!"
	@read -p "Digite 'sim' para continuar: " confirm; \
	if [ "$$confirm" = "sim" ]; then \
		$(DOCKER_COMPOSE) down -v; \
		echo "Volumes removidos."; \
	else \
		echo "Operação cancelada."; \
	fi

.DEFAULT_GOAL := help