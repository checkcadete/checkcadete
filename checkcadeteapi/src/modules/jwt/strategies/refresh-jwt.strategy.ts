import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import type { Request } from 'express';
import * as bcrypt from 'bcrypt';

import { UsersService } from '../../users/users.service';
import { isManualBlockActive } from '../../users/utils/block.util';
import { AccessService } from '../../access/access.service';

interface RefreshJwtPayload {
  sub: string; // sub é o ID do usuário, conforme definido na estratégia de autenticação JWT
}

const extractRefreshTokenFromCookie = (request: Request): string | null =>
  request?.cookies?.refresh_token ?? null;

@Injectable()
export class RefreshJwtStrategy extends PassportStrategy(Strategy, 'jwt-refresh') {
  constructor(
    config: ConfigService,
    private readonly usersService: UsersService,
    private readonly accessService: AccessService,
  ) {
    super({
      passReqToCallback: true, // Permite que a função validate receba o objecto de requisição como primeiro argumento, necessário para extrair o refresh token do cookie
      jwtFromRequest: ExtractJwt.fromExtractors([extractRefreshTokenFromCookie]),
      ignoreExpiration: false,
      secretOrKey: config.getOrThrow<string>('jwt.refreshSecret'),
    });
  }

  async validate(request: Request, payload: RefreshJwtPayload) {
    const refreshToken = extractRefreshTokenFromCookie(request);
    const user = await this.usersService.findByIdWithRefreshToken(payload.sub);

    if (
      !refreshToken ||
      !user ||
      isManualBlockActive(user) ||
      !user.refreshTokenHash ||
      !(await bcrypt.compare(refreshToken, user.refreshTokenHash))
    ) {
      throw new UnauthorizedException();
    }

    const { refreshTokenHash: _refreshTokenHash, ...authenticatedUser } = user;
    return { ...authenticatedUser, ...(await this.accessService.resolve(authenticatedUser)) };
  }
}
