import { Injectable, UnauthorizedException } from '@nestjs/common';

import { randomUUID, timingSafeEqual } from 'crypto';

import { IntraService } from '../integrations/intra/intra.service';
import { UsersService } from '../users/users.service';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { RedisService } from '../../redis/redis.service';
import { AccessService } from '../access/access.service';
import { isManualBlockActive } from '../users/utils/block.util';
import { LoginRejectedException } from './auth.errors';

export type LoginIntent = 'app' | 'admin';

interface OAuthStatePayload {
  type: 'oauth';
  intent: LoginIntent;
  nonce: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly intraService: IntraService,

    private readonly usersService: UsersService,

    private readonly jwtService: JwtService,

    private readonly config: ConfigService,

    private readonly redisService: RedisService,

    private readonly accessService: AccessService,
  ) {}

  // O método `login` inicia o fluxo de autenticação OAuth com o Intra. Ele gera um estado OAuth assinado usando JWT, que inclui o tipo de autenticação, a intenção (app ou admin) e um nonce aleatório para proteger contra ataques de repetição. Em seguida, ele constrói a URL de autorização do Intra usando o estado gerado e retorna tanto o estado quanto a URL de autorização para que o cliente possa redirecionar o usuário para o Intra.
  login(intent: LoginIntent = 'app') {
    // Gera um estado OAuth assinado usando JWT, que inclui o tipo de autenticação, a intenção (app ou admin) e um nonce aleatório para proteger contra ataques de repetição.
    const state = this.jwtService.sign(
      {
        type: 'oauth',
        intent,
        nonce: randomUUID(), // Gera um identificador único aleatório (UUID) para o nonce, que é usado para proteger contra ataques de repetição. O nonce é incluído no payload do estado OAuth e será verificado posteriormente durante o callback do OAuth para garantir que a solicitação seja legítima.
      } satisfies OAuthStatePayload,
      { expiresIn: '10m' },
    );

    const authorizationUrl = this.intraService.buildAuthorizationUrl(state);

    return {
      state,
      authorizationUrl,
    };
  }

  async callback(
    code: string | undefined,
    state: string | undefined,
    storedState?: string,
  ) {
    // Valida o estado OAuth recebido do Intra comparando-o com o estado armazenado no cookie. Se o estado for inválido ou expirado, lança uma exceção de não autorizado. Se o estado for válido, retorna a intenção de login (app ou admin) para determinar o fluxo de autenticação apropriado.
    const intent = this.validateOAuthState(state, storedState);

    if (!code) {
      throw new UnauthorizedException('Código OAuth em falta.');
    }

    // Troca o código OAuth recebido do Intra por um token de acesso usando o serviço IntraService. O token de acesso é necessário para obter informações do usuário autenticado no Intra.
    const token = await this.intraService.exchangeCode(code);

    // Obtém o perfil do usuário autenticado no Intra usando o token de acesso obtido na etapa anterior
    const intraUser = await this.intraService.getMe(token.access_token);

    // Cria ou actualiza o usuário no banco de dados com base nas informações obtidas do Intra
    const user = await this.usersService.findOrCreateFromIntra(intraUser);

    // Conta bloqueada: os guards JWT recusariam todos os pedidos (401), por isso nem se cria sessão
    if (isManualBlockActive(user)) {
      throw new LoginRejectedException(
        'blocked',
        `Login recusado: a conta ${user.login} está bloqueada.`,
      );
    }

    // Painel: contas STAFF/ADMIN da Intra ou super admin (um estudante só entra se estiver em SUPER_ADMINS)
    if (
      intent === 'admin' &&
      !(await this.accessService.resolve(user)).canAccessAdmin
    ) {
      throw new LoginRejectedException(
        'forbidden',
        'O acesso ao painel administrativo é exclusivo para membros staff.',
      );
    }

    // Armazena os tokens do Intra (access token e refresh token) no banco de dados e no Redis para o usuário autenticado. Isso permite que a aplicação faça chamadas autenticadas à API do Intra em nome do usuário.
    await this.intraService.storeUserTokens(user.id, token);

    // Emite tokens de acesso e refresh para o usuário autenticado
    const { accessToken, refreshToken } = await this.issueTokens(user);

    return {
      accessToken,
      refreshToken,
      user,
      intent,
    };
  }

  /**
   * Intenção (app/admin) a usar só para escolher para que frontend redireccionar quando o
   * callback falha. Lê o state SEM verificar a assinatura nem a validade (pode estar
   * expirado): isto não concede nada, e os URLs de destino vêm sempre da configuração.
   */
  intentHint(...states: (string | undefined)[]): LoginIntent {
    for (const candidate of states) {
      if (!candidate) continue;
      try {
        const payload =
          this.jwtService.decode<Partial<OAuthStatePayload> | null>(candidate);
        if (
          payload?.type === 'oauth' &&
          (payload.intent === 'app' || payload.intent === 'admin')
        ) {
          return payload.intent;
        }
      } catch {
        // State mal formado: tenta o próximo candidato
      }
    }
    return 'app';
  }

  private validateOAuthState(
    state: string | undefined,
    storedState?: string,
  ): LoginIntent {
    if (!state || !storedState || !this.safeEqual(state, storedState)) {
      throw new UnauthorizedException('Estado OAuth inválido ou expirado.');
    }

    try {
      const payload = this.jwtService.verify<OAuthStatePayload>(state);

      if (
        payload.type !== 'oauth' ||
        (payload.intent !== 'app' && payload.intent !== 'admin')
      ) {
        throw new UnauthorizedException('Estado OAuth inválido.');
      }

      return payload.intent;
    } catch {
      throw new UnauthorizedException('Estado OAuth inválido ou expirado.');
    }
  }

  private safeEqual(left: string, right: string): boolean {
    const leftBuffer = Buffer.from(left); // Cria um buffer a partir da string `left`, que representa o estado OAuth recebido do Intra. O buffer é uma representação binária da string, permitindo comparações seguras de bytes.
    const rightBuffer = Buffer.from(right);

    return (
      leftBuffer.length === rightBuffer.length &&
      timingSafeEqual(leftBuffer, rightBuffer) // Compara os buffers `leftBuffer` e `rightBuffer` de forma segura contra ataques de tempo, garantindo que a comparação seja feita em tempo constante, independentemente do conteúdo dos buffers. Isso ajuda a prevenir ataques de timing que poderiam explorar diferenças no tempo de execução para adivinhar o valor do estado OAuth.
    );
  }

  refresh(user: { id: string; role: string }) {
    return this.issueTokens(user);
  }

  async logout(refreshToken?: string) {
    if (!refreshToken) {
      return;
    }

    try {
      // Verifica se o refresh token fornecido é válido e corresponde ao hash armazenado no banco de dados para o usuário. Se for válido, remove o hash do refresh token do banco de dados, efetivamente invalidando o refresh token.
      const { sub } = this.jwtService.verify<{ sub: string }>(refreshToken, {
        secret: this.config.getOrThrow<string>('jwt.refreshSecret'),
        ignoreExpiration: true,
      });
      const user = await this.usersService.findByIdWithRefreshToken(sub);

      if (
        user?.refreshTokenHash &&
        (await bcrypt.compare(refreshToken, user.refreshTokenHash))
      ) {
        await this.usersService.updateRefreshTokenHash(user.id, null);
        await this.usersService.updateIntraCredentials(user.id, {
          accessTokenEncrypted: null,
          refreshTokenEncrypted: null,
          expiresAt: null,
        });
        await this.redisService.del(`intra:credentials:${user.id}`);
      }
    } catch {
      // Mesmo com token inválido, os cookies locais devem ser removidos.
    }
  }

  private async issueTokens(user: { id: string; role: string }) {
    const accessToken = this.jwtService.sign({
      sub: user.id, // sub: significa "subject" e é usado para identificar o usuário no payload do token JWT. Neste caso, estamos definindo o ID do usuário como o subject do token.
      role: user.role,
    });

    const refreshToken = this.jwtService.sign(
      { sub: user.id },
      {
        secret: this.config.getOrThrow<string>('jwt.refreshSecret'),
        expiresIn: this.config.getOrThrow<any>('jwt.refreshExpiresIn'),
      },
    );

    // Armazena o hash do refresh token no banco de dados para validação futura
    await this.usersService.updateRefreshTokenHash(
      user.id,
      await bcrypt.hash(refreshToken, 12), // O hash do refresh token é gerado usando o algoritmo bcrypt com um fator de custo de 12. Isso significa que o processo de hashing será mais lento, aumentando a segurança contra ataques de força bruta. O hash resultante é armazenado no banco de dados para validação futura, garantindo que mesmo que o banco de dados seja comprometido, os tokens reais não possam ser facilmente recuperados.
      // 12 é o factor de custo, que determina a complexidade do algoritmo de hashing. Quanto maior o valor, mais seguro será o hash, mas também mais tempo levará para gerar e verificar o hash. Um valor de 12 é considerado um bom equilíbrio entre segurança e desempenho.
    );

    return { accessToken, refreshToken };
  }
}
