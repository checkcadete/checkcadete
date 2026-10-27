import { Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { CacheModule } from '@nestjs/cache-manager';
import KeyvRedis from '@keyv/redis'; // Importa o adaptador KeyvRedis para usar o Redis como backend de cache com Keyv
import { Keyv } from 'keyv'; // Importa a biblioteca Keyv, que fornece uma interface de cache simples e flexível, permitindo o uso de diferentes backends de armazenamento, incluindo Redis.
import { RedisService } from './redis.service';

@Global()
@Module({
  imports: [
    CacheModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const host = configService.getOrThrow<string>('redis.host');
        const port = configService.getOrThrow<number>('redis.port');

        return {
          stores: [
            new Keyv({
              store: new KeyvRedis(`redis://${host}:${port}`),
            }),
          ],
        };
      },
    }),
  ],
  providers: [RedisService],
  exports: [RedisService, CacheModule], // Exporta o CacheModule para ser usado globalmente
})
export class RedisModule {}