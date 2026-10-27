# ============================================
# CHECKCADETE API - Makefile
# ============================================

# Variáveis
DOCKER_COMPOSE = docker compose
CONTAINER_NAME = checkcadete-postgres
DB_USER = checkcadete_user
DB_NAME = checkcadete

# Cores para output
GREEN = \033[0;32m
YELLOW = \033[0;33m
RED = \033[0;31m
NC = \033[0m # No Color

# ============================================
# COMANDOS PRINCIPAIS
# ============================================

.PHONY: help
help: ## Mostra esta ajuda
	@echo "$(GREEN)Comandos disponíveis:$(NC)"
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | \
		awk 'BEGIN {FS = ":.*?## "}; {printf "  $(YELLOW)%-20s$(NC) %s\n", $$1, $$2}'

.PHONY: up
up: ## Sobe o container do PostgreSQL
	@echo "$(GREEN)🐘 Subindo PostgreSQL...$(NC)"
	$(DOCKER_COMPOSE) up -d
	@echo "$(GREEN)✅ PostgreSQL rodando na porta 5432$(NC)"
	@$(MAKE) status

.PHONY: down
down: ## Para e remove o container
	@echo "$(YELLOW)🛑 Parando PostgreSQL...$(NC)"
	$(DOCKER_COMPOSE) down
	@echo "$(GREEN)✅ Container parado$(NC)"

.PHONY: restart
restart: ## Reinicia o container
	@echo "$(YELLOW)🔄 Reiniciando PostgreSQL...$(NC)"
	$(DOCKER_COMPOSE) restart
	@echo "$(GREEN)✅ PostgreSQL reiniciado$(NC)"

.PHONY: logs
logs: ## Mostra os logs do PostgreSQL
	$(DOCKER_COMPOSE) logs -f

.PHONY: status
status: ## Mostra o status do container
	@echo "$(GREEN)📊 Status do PostgreSQL:$(NC)"
	@$(DOCKER_COMPOSE) ps

# ============================================
# COMANDOS DO BANCO DE DADOS
# ============================================

.PHONY: db-shell
db-shell: ## Entra no shell do PostgreSQL
	@echo "$(GREEN)🐘 Entrando no PostgreSQL...$(NC)"
	docker exec -it $(CONTAINER_NAME) psql -U $(DB_USER) -d $(DB_NAME)

.PHONY: db-create
db-create: ## Cria o banco de dados (se não existir)
	@echo "$(GREEN)📦 Criando banco de dados $(DB_NAME)...$(NC)"
	docker exec -it $(CONTAINER_NAME) psql -U $(DB_USER) -c "CREATE DATABASE $(DB_NAME);" || true

.PHONY: db-drop
db-drop: ## DROP no banco de dados (CUIDADO!)
	@echo "$(RED)⚠️  Isso vai APAGAR o banco $(DB_NAME)!$(NC)"
	@read -p "Tem certeza? (digite 'sim' para confirmar): " confirm; \
	if [ "$$confirm" = "sim" ]; then \
		docker exec -it $(CONTAINER_NAME) psql -U $(DB_USER) -c "DROP DATABASE $(DB_NAME);"; \
		echo "$(GREEN)✅ Banco removido$(NC)"; \
	else \
		echo "$(YELLOW)Operação cancelada$(NC)"; \
	fi

.PHONY: db-reset
db-reset: down db-drop up ## Reseta o banco (drop + recreate)
	@echo "$(GREEN)✅ Banco resetado com sucesso!$(NC)"

.PHONY: db-backup
db-backup: ## Faz backup do banco para um arquivo .sql
	@echo "$(GREEN)💾 Fazendo backup...$(NC)"
	@mkdir -p backups
	docker exec -t $(CONTAINER_NAME) pg_dump -U $(DB_USER) $(DB_NAME) > backups/backup_$$(date +%Y%m%d_%H%M%S).sql
	@echo "$(GREEN)✅ Backup criado em backups/$(NC)"

.PHONY: db-restore
db-restore: ## Restaura backup (ex: make db-restore FILE=backup.sql)
	@if [ -z "$(FILE)" ]; then \
		echo "$(RED)❌ Informe o arquivo: make db-restore FILE=backup.sql$(NC)"; \
		exit 1; \
	fi
	@echo "$(GREEN)🔄 Restaurando backup $(FILE)...$(NC)"
	docker exec -i $(CONTAINER_NAME) psql -U $(DB_USER) $(DB_NAME) < $(FILE)
	@echo "$(GREEN)✅ Backup restaurado com sucesso!$(NC)"

# ============================================
# COMANDOS DO PRISMA
# ============================================

.PHONY: prisma-gen
prisma-gen: ## Gera o cliente Prisma
	@echo "$(GREEN)🔧 Gerando cliente Prisma...$(NC)"
	npx prisma generate

.PHONY: prisma-migrate
prisma-migrate: ## Cria e aplica migração (ex: make prisma-migrate NAME=init)
	@if [ -z "$(NAME)" ]; then \
		echo "$(RED)❌ Informe o nome da migração: make prisma-migrate NAME=init$(NC)"; \
		exit 1; \
	fi
	@echo "$(GREEN)📝 Criando migração $(NAME)...$(NC)"
	npx prisma migrate dev --name $(NAME)

.PHONY: prisma-deploy
prisma-deploy: ## Aplica migrações em produção
	@echo "$(GREEN)🚀 Aplicando migrações...$(NC)"
	npx prisma migrate deploy

.PHONY: prisma-studio
prisma-studio: ## Abre o Prisma Studio
	@echo "$(GREEN)🔍 Abrindo Prisma Studio...$(NC)"
	npx prisma studio

.PHONY: prisma-reset
prisma-reset: ## Reseta o banco com o Prisma
	@echo "$(RED)⚠️  Isso vai resetar o banco!$(NC)"
	@read -p "Tem certeza? (digite 'sim' para confirmar): " confirm; \
	if [ "$$confirm" = "sim" ]; then \
		npx prisma migrate reset --force; \
		echo "$(GREEN)✅ Banco resetado$(NC)"; \
	else \
		echo "$(YELLOW)Operação cancelada$(NC)"; \
	fi

# ============================================
# COMANDOS DO NESTJS
# ============================================

.PHONY: dev
dev: ## Roda o NestJS em modo desenvolvimento
	@echo "$(GREEN)🚀 Iniciando NestJS em modo desenvolvimento...$(NC)"
	npm run start:dev

.PHONY: build
build: ## Faz o build do projeto
	@echo "$(GREEN)📦 Buildando projeto...$(NC)"
	npm run build

.PHONY: start
start: ## Roda o NestJS em produção
	@echo "$(GREEN)🚀 Iniciando NestJS em produção...$(NC)"
	npm run start:prod

.PHONY: test
test: ## Roda os testes
	@echo "$(GREEN)🧪 Rodando testes...$(NC)"
	npm run test

.PHONY: lint
lint: ## Roda o linter
	@echo "$(GREEN)🔍 Rodando lint...$(NC)"
	npm run lint

# ============================================
# COMANDOS DE LIMPEZA
# ============================================

.PHONY: clean
clean: ## Limpa containers, volumes e arquivos temporários
	@echo "$(YELLOW)🧹 Limpando...$(NC)"
	$(DOCKER_COMPOSE) down -v
	rm -rf dist node_modules/.cache
	@echo "$(GREEN)✅ Limpeza concluída$(NC)"

.PHONY: prune
prune: ## Remove todos os recursos não utilizados do Docker (CUIDADO!)
	@echo "$(RED)⚠️  Isso vai remover todos containers, imagens e volumes não utilizados!$(NC)"
	@read -p "Tem certeza? (digite 'sim' para confirmar): " confirm; \
	if [ "$$confirm" = "sim" ]; then \
		docker system prune -a -f --volumes; \
		echo "$(GREEN)✅ Limpeza concluída$(NC)"; \
	else \
		echo "$(YELLOW)Operação cancelada$(NC)"; \
	fi

# ============================================
# COMANDOS DE INSTALAÇÃO
# ============================================

.PHONY: install
install: ## Instala todas as dependências
	@echo "$(GREEN)📦 Instalando dependências...$(NC)"
	npm install

.PHONY: setup
setup: install up prisma-gen ## Setup completo do projeto
	@echo "$(GREEN)✅ Projeto configurado com sucesso!$(NC)"
	@echo "$(GREEN)🌐 Prisma Studio: make prisma-studio$(NC)"
	@echo "$(GREEN)🚀 Dev: make dev$(NC)"

# ============================================
# COMANDOS DE UTILITÁRIOS
# ============================================

.PHONY: docker-shell
docker-shell: ## Entra no shell do container
	docker exec -it $(CONTAINER_NAME) sh

.PHONY: env
env: ## Mostra as variáveis de ambiente actuais
	@echo "$(GREEN)📋 Variáveis de ambiente:$(NC)"
	@cat .env | grep -v '^#' | grep -v '^$$'

# ============================================
# DEFAULT
# ============================================

.DEFAULT_GOAL := help