#!/bin/sh
set -e

echo "🐘 Verificando e aplicando migrações do Prisma..."
npx prisma migrate deploy

echo "🚀 Iniciando servidor NestJS em produção..."
exec node dist/src/main.js
