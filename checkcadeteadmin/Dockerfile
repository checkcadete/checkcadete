# Stage 1: Dependencies
FROM node:20-alpine AS deps
RUN apk add --no-cache libc6-compat
WORKDIR /app

COPY package*.json ./
RUN npm ci

# Stage 2: Builder
FROM node:20-alpine AS builder
WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Variáveis em tempo de build (Next.js inlines NEXT_PUBLIC_* durante o build)
ARG NEXT_PUBLIC_APP_NAME="CheckCadeteAdmin"
ARG NEXT_PUBLIC_API_URL=""
ARG API_URL="http://localhost:3000"
ARG NEXT_PUBLIC_APP_URL=""
ARG NEXT_PUBLIC_MEAL_IMAGE_BASE_URL=""
ARG NEXT_PUBLIC_LEGACY_QR_AES_KEY=""
# Endereço do app dos cadetes, gravado nos QR codes dos postos
ARG NEXT_PUBLIC_CADET_APP_URL=""
# MinIO na rede interna (proxy /storage do next.config)
ARG STORAGE_INTERNAL_URL="http://minio:9000"

ENV NEXT_PUBLIC_APP_NAME=$NEXT_PUBLIC_APP_NAME
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ENV API_URL=$API_URL
ENV NEXT_PUBLIC_APP_URL=$NEXT_PUBLIC_APP_URL
ENV NEXT_PUBLIC_MEAL_IMAGE_BASE_URL=$NEXT_PUBLIC_MEAL_IMAGE_BASE_URL
ENV NEXT_PUBLIC_LEGACY_QR_AES_KEY=$NEXT_PUBLIC_LEGACY_QR_AES_KEY
ENV NEXT_PUBLIC_CADET_APP_URL=$NEXT_PUBLIC_CADET_APP_URL
ENV STORAGE_INTERNAL_URL=$STORAGE_INTERNAL_URL
ENV NEXT_TELEMETRY_DISABLED=1

RUN npm run build

# Stage 3: Runner (Produção com output standalone)
FROM node:20-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3002
ENV HOSTNAME="0.0.0.0"
ENV NEXT_TELEMETRY_DISABLED=1

RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public

# Prepara a pasta de cache do Next.js
RUN mkdir .next && chown nextjs:nodejs .next

# Copia os ficheiros gerados pelo standalone
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs

EXPOSE 3000

CMD ["node", "server.js"]
