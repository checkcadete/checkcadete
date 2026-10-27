import { Module } from '@nestjs/common';
import { JwtModule, JwtModuleOptions } from '@nestjs/jwt';

import { ConfigService } from '@nestjs/config';

@Module({
  imports: [
    JwtModule.registerAsync({ // Configura o módulo JWT de forma assíncrona, permitindo que as opções sejam carregadas dinamicamente a partir do serviço de configuração
      inject: [ConfigService], // Injeta o serviço de configuração para acessar as variáveis de ambiente

      useFactory: async (config: ConfigService): Promise<JwtModuleOptions> => ({
        secret: config.getOrThrow<string>('jwt.secret'),

        signOptions: {
          expiresIn: config.getOrThrow<any>('jwt.expiresIn'),
        },
      }),
    }),
  ],

  exports: [JwtModule],
})
export class AuthJwtModule {}
