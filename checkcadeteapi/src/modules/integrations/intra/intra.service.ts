import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { INTRA_RESPONSE_TYPE, INTRA_SCOPE } from './intra.constants';
import { IntraClient } from './intra.client';
import { IntraTokenCipherService } from './intra-token-cipher.service';
import { UsersService } from '../../users/users.service';
import {
  IntraCursusDetails,
  IntraEvent,
  IntraTokenResponse,
  IntraUserProfile,
} from './intra.types';
import { RedisService } from '../../../redis/redis.service';
import { HttpService } from '@nestjs/axios';

import type { Role } from '../../../../generated/prisma/enums';

/** Cursus usado nos eventos do staff (42cursus). */
const STAFF_EVENTS_CURSUS_ID = 21;

interface CachedIntraCredentials {
  accessTokenEncrypted: string;
  refreshTokenEncrypted: string | null;
  expiresAt: string | null;
}

@Injectable()
export class IntraService {
  constructor(
    private readonly intraClient: IntraClient,
    private readonly configService: ConfigService,
    private readonly usersService: UsersService,
    private readonly tokenCipher: IntraTokenCipherService,
    private readonly redisService: RedisService,
    private readonly http: HttpService,
    private readonly config: ConfigService,
  ) {}

  buildAuthorizationUrl(state: string): string {
    const oauthUrl = this.configService.getOrThrow<string>('oauth.oauthUrl');

    const clientId = this.configService.getOrThrow<string>('oauth.clientId');

    const redirectUri =
      this.configService.getOrThrow<string>('oauth.redirectUri');

    const url = new URL(`${oauthUrl}/authorize`);

    url.searchParams.set('client_id', clientId);

    url.searchParams.set('redirect_uri', redirectUri);

    url.searchParams.set('response_type', INTRA_RESPONSE_TYPE);

    url.searchParams.set('scope', INTRA_SCOPE);

    url.searchParams.set('state', state);
    // ex: https://api.intra.42.fr/oauth/authorize?client_id=CLIENT_ID&redirect_uri=REDIRECT_URI&response_type=code&scope=public%20projects%20groups%20forum&state=STATE
    return url.toString();
  }

  async exchangeCode(code: string) {
    return this.intraClient.exchangeCode(code);
  }

  async getMe(accessToken: string) {
    return this.intraClient.getMe(accessToken);
  }

  async storeUserTokens(userId: string, token: IntraTokenResponse) {
    const expiresAt = new Date(Date.now() + token.expires_in * 1000);

    // Armazena os tokens de acesso e refresh no banco de dados e no cache Redis, criptografando-os antes de armazenar. O token de acesso é criptografado usando o serviço IntraTokenCipherService, e o token de refresh é opcionalmente criptografado se estiver presente. A data de expiração do token de acesso é calculada com base no tempo actual mais o tempo de expiração fornecido pelo Intra.
    await this.usersService.updateIntraCredentials(userId, {
      accessTokenEncrypted: this.tokenCipher.encrypt(token.access_token),
      refreshTokenEncrypted: token.refresh_token
        ? this.tokenCipher.encrypt(token.refresh_token)
        : null,
      expiresAt,
    });

    // Actualiza o cache Redis com as credenciais do Intra para o usuário, garantindo que as próximas requisições possam obter rapidamente os tokens válidos sem precisar consultar o banco de dados. O cache é atualizado com os tokens criptografados e a data de expiração calculada.
    await this.cacheIntraCredentials(userId, {
      accessTokenEncrypted: this.tokenCipher.encrypt(token.access_token),
      refreshTokenEncrypted: token.refresh_token
        ? this.tokenCipher.encrypt(token.refresh_token)
        : null,
      expiresAt: expiresAt.toISOString(),
    });
  }

  async getEvents(
    user: Readonly<{
      id: string;
      campusId: number | null;
      cursusId: number | null;
      role: string;
    }>,
    rangeBegin: string | undefined,
    page: number,
    perPage: number,
  ) {
    const isStaff = user.role !== 'STUDENT'; // STAFF ou ADMIN

    // O staff vê os eventos do campus inteiro; o cursus 42cursus só serve de
    // valor de referência. Variável local: o `request.user` partilhado pelo
    // resto do pedido (guards, interceptors, logs) não pode ser alterado.
    const cursusId = isStaff ? STAFF_EVENTS_CURSUS_ID : user.cursusId;

    if (!user.campusId || !cursusId) {
      throw new BadRequestException(
        'O utilizador não possui campus ou cursus actual definido.',
      );
    }

    // Obter o token de acesso válido (renovar se necessário)
    const accessToken = await this.getValidAccessToken(user.id);

    return this.intraClient.getEvents(
      accessToken,
      user.campusId,
      cursusId,
      isStaff,
      rangeBegin,
      page,
      perPage,
    );
  }

  private async getValidAccessToken(userId: string): Promise<string> {
    // Tenta obter as credenciais do Intra do cache Redis ou do banco de dados
    const credentials = await this.resolveIntraCredentials(userId);

    if (!credentials?.accessTokenEncrypted) {
      throw new UnauthorizedException(
        'A sessão do Intra não está disponível. Faça login novamente.',
      );
    }

    // Verifica se o token de acesso está prestes a expirar (menos de 30 segundos restantes)
    const expiresAt = credentials.expiresAt
      ? new Date(credentials.expiresAt)
      : null;

    const expiresSoon =
      !expiresAt || expiresAt.getTime() <= Date.now() + 30_000;

    // Se o token de acesso ainda for válido, retorna-o; caso contrário, tenta renovar usando o refresh token
    if (!expiresSoon) {
      return this.tokenCipher.decrypt(credentials.accessTokenEncrypted);
    }

    if (!credentials.refreshTokenEncrypted) {
      throw new UnauthorizedException(
        'A sessão do Intra expirou. Faça login novamente.',
      );
    }

    // Se o token de acesso estiver prestes a expirar, tenta renovar usando o refresh token
    const token = await this.intraClient.refreshAccessToken(
      this.tokenCipher.decrypt(credentials.refreshTokenEncrypted),
    );

    // Armazena os novos tokens no banco de dados e no cache Redis
    await this.storeUserTokens(userId, {
      ...token,
      refresh_token:
        token.refresh_token ??
        this.tokenCipher.decrypt(credentials.refreshTokenEncrypted),
    });

    return token.access_token;
  }

  private async resolveIntraCredentials(
    userId: string,
  ): Promise<CachedIntraCredentials | null> {
    // Primeiro, tenta obter as credenciais do cache Redis
    const cachedCredentials = await this.getCachedIntraCredentials(userId);

    if (cachedCredentials?.accessTokenEncrypted) {
      const expiresAt = cachedCredentials.expiresAt
        ? new Date(cachedCredentials.expiresAt)
        : null;

      // Se o token de acesso ainda for válido (não expirou), retorna as credenciais em cache
      if (!expiresAt || expiresAt.getTime() > Date.now() + 30_000) {
        return cachedCredentials;
      }
    }

    // Se não houver credenciais em cache ou se o token de acesso estiver prestes a expirar, busca as credenciais do banco de dados
    const storedCredentials =
      await this.usersService.findIntraCredentials(userId);

    // Se não houver credenciais armazenadas no banco de dados, retorna as credenciais em cache (mesmo que estejam expiradas) ou null
    if (!storedCredentials?.intraAccessTokenEncrypted) {
      return cachedCredentials;
    }

    // Se houver credenciais armazenadas no banco de dados, actualiza o cache Redis com essas credenciais e retorna-as
    const storedExpiresAt = storedCredentials.intraTokenExpiresAt as
      Date | null | undefined;

    const resolvedCredentials: CachedIntraCredentials = {
      accessTokenEncrypted: storedCredentials.intraAccessTokenEncrypted,
      refreshTokenEncrypted: storedCredentials.intraRefreshTokenEncrypted,
      expiresAt: storedExpiresAt ? storedExpiresAt.toISOString() : null,
    };

    // Actualiza o cache Redis com as credenciais resolvidas do banco de dados
    await this.cacheIntraCredentials(userId, resolvedCredentials);

    return resolvedCredentials;
  }

  private async getCachedIntraCredentials(
    userId: string,
  ): Promise<CachedIntraCredentials | null> {
    const cachedValue = await this.redisService.get(this.getCacheKey(userId));

    if (!cachedValue) {
      return null;
    }

    try {
      return JSON.parse(cachedValue) as CachedIntraCredentials;
    } catch {
      return null;
    }
  }

  private async cacheIntraCredentials(
    userId: string,
    credentials: CachedIntraCredentials,
  ) {
    // TTL (Time To Live) é o tempo que um item permanece no cache antes de ser considerado expirado. Ao definir um TTL adequado, você garante que as credenciais em cache sejam actualizadas periodicamente, evitando o uso de tokens expirados e melhorando a eficiência do sistema.
    const expiresAt = credentials.expiresAt
      ? new Date(credentials.expiresAt)
      : null;

    // Calcula o tempo de vida (TTL) em segundos para o cache Redis com base na data de expiração das credenciais. Se a data de expiração estiver definida, calcula a diferença entre a data de expiração e a hora actual, adicionando 60 segundos extras para garantir que o cache seja actualizado antes da expiração real. Se a data de expiração não estiver definida, o TTL será indefinido, permitindo que o Redis use seu comportamento padrão.
    const ttlSeconds = expiresAt
      ? Math.max(60, Math.ceil((expiresAt.getTime() - Date.now()) / 1000) + 60)
      : undefined;

    try {
      await this.redisService.set(
        this.getCacheKey(userId),
        JSON.stringify(credentials),
        ttlSeconds,
      );
    } catch {
      // Redis é apenas cache; a BD continua a ser a fonte de verdade.
    }
  }

  private getCacheKey(userId: string) {
    return `intra:credentials:${userId}`;
  }

  async getEventById(userId: string, eventId: number): Promise<IntraEvent> {
    const accessToken = await this.getValidAccessToken(userId);

    return this.intraClient.getEventById(accessToken, eventId);
  }

  async getEventUsers(
    userId: string,
    eventId: number,
    page: number,
    perPage: number,
  ) {
    const accessToken = await this.getValidAccessToken(userId);

    return this.intraClient.getEventUsers(accessToken, eventId, page, perPage);
  }

  async getCursus(
    userId: string,
    userLogin: string,
    cursusId: number,
    role: Role,
  ): Promise<IntraCursusDetails[]> {
    const accessToken = await this.getValidAccessToken(userId);
    return this.intraClient.getCursus(accessToken, userLogin, cursusId, role);
  }

  async getCursusUsers(
    userId: string,
    cursusId: number,
    rangeBegin: string | undefined,
    page: number,
    perPage: number,
  ) {
    const accessToken = await this.getValidAccessToken(userId);

    return this.intraClient.getCursusUsers(
      accessToken,
      cursusId,
      rangeBegin,
      page,
      perPage,
    );
  }

  async getUserProfileByUser(
    userId: string,
    user: string,
    cursusId: number,
  ): Promise<IntraUserProfile> {
    const accessToken = await this.getValidAccessToken(userId);
    return this.intraClient.getUserProfileByUser(accessToken, user, cursusId);
  }

  async getCdnImage(userId: string, url: string) {
    const accessToken = await this.getValidAccessToken(userId);

    return this.intraClient.getCdnImage(accessToken, url);
  }

  async getCursusUsersByIds(
    userId: string,
    cursusId: number,
    userIds: number[],
    activeOnly = true,
  ) {
    const accessToken = await this.getValidAccessToken(userId);

    return this.intraClient.getCursusUsersByIds(
      accessToken,
      cursusId,
      userIds,
      activeOnly,
    );
  }
}
