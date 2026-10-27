import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import type { Request } from 'express';

import { UsersService } from '../../users/users.service';
import { isManualBlockActive } from '../../users/utils/block.util';
import { AccessService } from '../../access/access.service';

interface JwtPayload {
  sub: string; // sub é o ID do usuário, conforme definido na estratégia de autenticação JWT
}

const extractAccessTokenFromCookie = (request: Request): string | null =>
  request?.cookies?.access_token ?? null;

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService,
    private readonly usersService: UsersService,
    private readonly accessService: AccessService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([extractAccessTokenFromCookie]), // Define a função de extração do token JWT a partir do cookie 'access_token' presente na requisição. A função 'ExtractJwt.fromExtractors' permite especificar uma lista de funções de extração personalizadas, e neste caso, estamos usando a função 'extractAccessTokenFromCookie' para obter o token JWT do cookie.
      ignoreExpiration: false, // Define se a expiração do token JWT deve ser ignorada. Neste caso, está definido como 'false', o que significa que a expiração do token será verificada e tokens expirados serão rejeitados.
      secretOrKey: config.getOrThrow<string>('jwt.secret'),
    });
  }

  async validate(payload: JwtPayload) {
    const user = await this.usersService.findById(payload.sub);

    if (!user || isManualBlockActive(user)) {
      throw new UnauthorizedException();
    }

    // Junta isSuperAdmin, canAccessAdmin e permissions (calculados a cada pedido, por isso retirar acesso é imediato)
    return { ...user, ...(await this.accessService.resolve(user)) }; // Retorna o usuário encontrado com base no ID presente no payload do token JWT. Este objecto de usuário será anexado ao objeto de requisição e estará disponível para os manipuladores de rota subsequentes, permitindo que eles acessem informações sobre o usuário autenticado.
  }
}
