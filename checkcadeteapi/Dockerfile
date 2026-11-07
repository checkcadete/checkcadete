# Stage 1: Dependencies
FROM node:20-alpine AS deps
WORKDIR /app

# Necessário para Prisma no Alpine
RUN apk add --no-cache openssl libc6-compat

COPY package*.json ./
COPY prisma ./prisma/
RUN npm ci

# Stage 2: Builder
FROM node:20-alpine AS builder
WORKDIR /app

RUN apk add --no-cache openssl

COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Gera o client do Prisma (em ./generated/prisma)
RUN npx prisma generate

# Compila a aplicação NestJS
RUN npm run build

# Remove dependências de dev mantendo as de prod
RUN npm prune --omit=dev

# Stage 3: Runner (Produção)
FROM node:20-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000

# OpenSSL é obrigatório para Prisma rodar no Alpine
RUN apk add --no-cache openssl dumb-init

# Usuário de sistema não-root
RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 nestjs

# Copia arquivos necessários do builder
COPY --from=builder --chown=nestjs:nodejs /app/node_modules ./node_modules
COPY --from=builder --chown=nestjs:nodejs /app/dist ./dist
COPY --from=builder --chown=nestjs:nodejs /app/generated ./generated
COPY --from=builder --chown=nestjs:nodejs /app/prisma ./prisma
COPY --from=builder --chown=nestjs:nodejs /app/prisma.config.ts ./prisma.config.ts
COPY --from=builder --chown=nestjs:nodejs /app/package*.json ./
# Logótipos dos PDFs (convites, QR Codes da turma), lidos de process.cwd()/assets
COPY --from=builder --chown=nestjs:nodejs /app/assets ./assets
COPY --chown=nestjs:nodejs docker-entrypoint.sh ./docker-entrypoint.sh

RUN tr -d '\r' < ./docker-entrypoint.sh > ./entrypoint.sh && \
    mv ./entrypoint.sh ./docker-entrypoint.sh && \
    chmod +x ./docker-entrypoint.sh

USER nestjs

EXPOSE 3000

ENTRYPOINT ["/usr/bin/dumb-init", "--"]
CMD ["./docker-entrypoint.sh"]
