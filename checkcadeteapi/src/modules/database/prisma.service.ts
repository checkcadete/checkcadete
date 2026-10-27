import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaClient } from '../../../generated/prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  private readonly pool: Pool;

  constructor(private configService: ConfigService) {
    // 1. Pegamos a URL do banco do ConfigService injetado
    const connectionString = configService.getOrThrow('database.url');

    // 2. Criamos o Pool de forma única para esta instância
    // Pool de conexões do PostgreSQL, que gerencia múltiplas conexões para melhorar a performance.
    const pool = new Pool({
      connectionString,
      max: 20, // Número máximo de conexões no pool
      idleTimeoutMillis: 30000, // Tempo máximo que uma conexão pode ficar ociosa antes de ser fechada
      connectionTimeoutMillis: 5000, // Tempo máximo para tentar estabelecer uma conexão antes de falhar
    });
    const adapter = new PrismaPg(pool);

    // 3. Passamos o adapter para o super (PrismaClient)
    super({
      adapter,
      log:
        process.env.NODE_ENV === 'development'
          ? ['query', 'info', 'warn', 'error']
          : ['warn', 'error'],
    });

    this.pool = pool;
  }

  // Método chamado quando o módulo é inicializado, garantindo que o Prisma se conecte ao banco de dados.
  async onModuleInit() {
    await this.$connect();
  }

  // Método chamado quando o módulo é destruído, garantindo que o Prisma feche suas conexões corretamente.
  async onModuleDestroy() {
    await this.$disconnect();
    await this.pool.end(); // Fecha o pool de conexões do driver PG
  }
}
