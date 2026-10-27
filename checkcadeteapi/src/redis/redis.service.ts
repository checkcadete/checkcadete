import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, RedisClientType } from 'redis';

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name); // Logger para registrar mensagens relacionadas ao serviço Redis
  private client: RedisClientType | null = null; // Cliente Redis, que será inicializado na função onModuleInit e usado para interagir com o banco de dados Redis

  constructor(private readonly configService: ConfigService) {}

  async onModuleInit() {
    const host = this.configService.getOrThrow<string>('redis.host');
    const port = this.configService.getOrThrow<number>('redis.port');

    // Cria um cliente Redis usando as configurações de host e porta fornecidas pelo ConfigService. O cliente é configurado para se conectar ao servidor Redis especificado.
    this.client = createClient({
      socket: {
        // Configurações do socket para o cliente Redis, incluindo host e porta
        host,
        port,
      },
    });

    this.client.on('error', (error) => {
      this.logger.error('Redis connection error', error);
    });

    await this.client.connect();
  }

  async onModuleDestroy() {
    if (this.client?.isOpen) {
      await this.client.quit();
    }
  }

  // Helper que garante a existência do cliente e satisfaz a verificação de tipos
  private get getClient(): RedisClientType {
    if (!this.client) {
      throw new Error('Redis client is not initialized.');
    }
    return this.client;
  }

  async get(key: string): Promise<string | null> {
    return this.getClient.get(key);
  }

  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    if (ttlSeconds && ttlSeconds > 0) {
      await this.getClient.set(key, value, { EX: ttlSeconds });
      return;
    }

    await this.getClient.set(key, value);
  }

  async del(key: string): Promise<number> {
    return this.getClient.del(key);
  }
}
