import {
  BadGatewayException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { AccessService } from '../../access/access.service';

import { firstValueFrom } from 'rxjs';
import { AxiosError } from 'axios';

import {
  IntraEvent,
  IntraPaginatedResponse,
  IntraTokenResponse,
  IntraUserProfile,
  IntraUser,
  IntraCursusDetails,
  IntraCursusUser,
} from './intra.types';

import { Role } from '../../../../generated/prisma/enums';

@Injectable()
export class IntraClient {
  constructor(
    private readonly http: HttpService,
    private readonly config: ConfigService,
    private readonly accessService: AccessService,
  ) {}

  async exchangeCode(code: string): Promise<IntraTokenResponse> {
    try {
      // Cria um objeto URLSearchParams com os parâmetros (application/x-www-form-urlencoded) necessários para a troca do código de autorização por um token de acesso
      const body = new URLSearchParams({
        grant_type: 'authorization_code', // constante para indicar que estamos trocando um código de autorização por um token de acesso
        client_id: this.config.getOrThrow('oauth.clientId'),
        client_secret: this.config.getOrThrow('oauth.clientSecret'),
        code, // o código de autorização recebido do Intra
        redirect_uri: this.config.getOrThrow('oauth.redirectUri'),
      });

      const oauthUrl = this.config.getOrThrow<string>('oauth.oauthUrl');

      // Faz uma requisição POST para o endpoint de token do Intra, enviando os parâmetros necessários para a troca do código de autorização por um token de acesso
      // firstValueFrom é usado para converter o Observable retornado pelo HttpService em uma Promise, permitindo o uso de async/await
      const { data } = await firstValueFrom(
        this.http.post<IntraTokenResponse>(
          `${oauthUrl}/token`,
          body.toString(),
          {
            headers: {
              'Content-Type': 'application/x-www-form-urlencoded',
            },
          },
        ),
      );

      return data;
    } catch (error) {
      if (error instanceof AxiosError) {
        throw new UnauthorizedException(
          error.response?.data ?? 'Erro ao autenticar no Intra.',
        );
      }

      throw error;
    }
  }

  async getMe(accessToken: string): Promise<IntraUserProfile> {
    try {
      const baseUrl = this.config.getOrThrow<string>('oauth.baseUrl');

      const { data } = await firstValueFrom(
        this.http.get<IntraUserProfile>(`${baseUrl}/v2/me`, {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }),
      );

      return data;
    } catch (error) {
      if (error instanceof AxiosError) {
        if (error.response?.status === 404) {
          throw new NotFoundException(
            'Estudante não encontrado no curso especificado.',
          );
        }

        throw new UnauthorizedException(error.response?.data);
      }

      throw error;
    }
  }

  async refreshAccessToken(refreshToken: string): Promise<IntraTokenResponse> {
    try {
      const body = new URLSearchParams({
        grant_type: 'refresh_token',
        client_id: this.config.getOrThrow('oauth.clientId'),
        client_secret: this.config.getOrThrow('oauth.clientSecret'),
        refresh_token: refreshToken,
      });
      const oauthUrl = this.config.getOrThrow<string>('oauth.oauthUrl');
      const { data } = await firstValueFrom(
        this.http.post<IntraTokenResponse>(
          `${oauthUrl}/token`,
          body.toString(),
          {
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          },
        ),
      );

      return data;
    } catch (error) {
      if (error instanceof AxiosError) {
        throw new UnauthorizedException(
          error.response?.data ?? 'Não foi possível renovar o token do Intra.',
        );
      }

      throw error;
    }
  }

  async getEvents(
    accessToken: string,
    campusId: number,
    cursusId?: number,
    isStaff: boolean = false,
    rangeBegin: string | undefined = undefined,
    page: number = 1,
    perPage: number = 20,
  ): Promise<IntraPaginatedResponse<IntraEvent[]>> {
    const apiUrl = this.config.getOrThrow<string>('oauth.baseUrl');

    // 1. Define a rota correta dinamicamente com base no perfil (Staff ou Aluno)
    const endpoint = isStaff
      ? `/v2/campus/${campusId}/events`
      : `/v2/campus/${campusId}/cursus/${cursusId}/events`;

    // 2. Faz a chamada HTTP sem enviar o filter[cursus_id]
    const response = await firstValueFrom(
      this.http.get<IntraEvent[]>(`${apiUrl}${endpoint}`, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
        params: {
          'range[begin_at]': rangeBegin, // Define o intervalo de datas para os eventos
          'page[number]': page, // Define o número da página a ser retornada
          'page[size]': perPage, // Define o número de itens por página a ser retornado
        },
      }),
    );

    return {
      data: response.data,
      headers: response.headers,
    };
  }

  async getEventById(
    accessToken: string,
    eventId: number,
  ): Promise<IntraEvent> {
    const apiUrl = this.config.getOrThrow<string>('oauth.baseUrl');

    try {
      const response = await firstValueFrom(
        this.http.get<IntraEvent>(`${apiUrl}/v2/events/${eventId}`, {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }),
      );

      return response.data;
    } catch (error) {
      // Só um 404 da Intra significa "evento inexistente". Sessão expirada ou
      // falha da Intra não podem chegar ao cliente como 404 nem como um 500
      // genérico com o erro do axios.
      if (error instanceof AxiosError) {
        const status = error.response?.status;

        if (status === 404) {
          throw new NotFoundException('Evento não encontrado.');
        }

        if (status === 401) {
          throw new UnauthorizedException(
            'A sessão do Intra expirou. Faça login novamente.',
          );
        }

        throw new BadGatewayException(
          'Não foi possível obter o evento da Intra. Tente novamente.',
        );
      }

      throw error;
    }
  }

  async getEventUsers(
    accessToken: string,
    eventId: number,
    page = 1,
    perPage = 30,
  ): Promise<IntraPaginatedResponse<IntraUser[]>> {
    const apiUrl = this.config.getOrThrow<string>('oauth.baseUrl');

    const response = await firstValueFrom(
      this.http.get<IntraUser[]>(`${apiUrl}/v2/events/${eventId}/users`, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
        params: {
          'page[number]': page,
          'page[size]': perPage,
        },
      }),
    );

    return {
      data: response.data,
      headers: response.headers,
    };
  }

  async getCursus(
    accessToken: string,
    userLogin: string,
    cursusId: number,
    role: Role,
  ): Promise<IntraCursusDetails[]> {
    const CURSUS_IDS = [
      21, //  42cursus
      66, //  c-piscine-reloaded
      9, //  c-piscine
      3, //  discovery-piscine-web-programming-essentials
    ];

    const apiUrl = this.config.getOrThrow<string>('oauth.baseUrl');
    const isSuperAdmin = this.accessService.isSuperAdmin(userLogin);

    const response = await firstValueFrom(
      this.http.get<IntraCursusDetails[]>(`${apiUrl}/v2/cursus`, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
        params: {
          'filter[id]':
            role !== Role.STUDENT || isSuperAdmin
              ? CURSUS_IDS.join(',')
              : cursusId.toString(),
          'page[number]': 1,
          'page[size]': 100,
        },
      }),
    );
    return response.data;
  }

  async getCursusUsers(
    accessToken: string,
    cursusId: number,
    rangeBegin: string | undefined,
    page: number,
    perPage: number,
  ): Promise<IntraPaginatedResponse<IntraCursusUser[]>> {
    const apiUrl = this.config.getOrThrow<string>('oauth.baseUrl');

    const response = await firstValueFrom(
      this.http.get<IntraCursusUser[]>(
        `${apiUrl}/v2/cursus/${cursusId}/cursus_users`,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },

          params: {
            'filter[campus_id]': 68,
            'filter[active]': true,
            'range[begin_at]': rangeBegin,
            'page[number]': page,
            'page[size]': perPage,
          },
        },
      ),
    );

    return {
      data: response.data,
      headers: response.headers,
    };
  }

  async getUserProfileByUser(
    accessToken: string,
    user: string,
    cursusId: number,
  ): Promise<IntraUserProfile> {
    try {
      const baseUrl = this.config.getOrThrow<string>('oauth.baseUrl');

      const { data } = await firstValueFrom(
        this.http.get<IntraUserProfile>(
          `${baseUrl}/v2/users/${user.trim().toLowerCase()}`,
          {
            headers: {
              Authorization: `Bearer ${accessToken}`,
            },
            params: {
              'filter[campus_id]': 68,
              'filter[cursus_id]': cursusId.toString(),
            },
          },
        ),
      );

      return data;
    } catch (error) {
      // Um login inexistente é 404 na Intra: não pode chegar ao cliente como 401,
      // senão o admin trata-o como sessão expirada (e vice-versa).
      if (error instanceof AxiosError) {
        const status = error.response?.status;

        if (status === 404) {
          throw new NotFoundException('Estudante não encontrado na Intra.');
        }

        if (status === 401) {
          throw new UnauthorizedException(
            'A sessão do Intra expirou. Faça login novamente.',
          );
        }

        throw new BadGatewayException(
          'Não foi possível consultar o estudante na Intra. Tente novamente.',
        );
      }

      throw error;
    }
  }

  // As fotos do CDN da Intra (cdn.intra.42.fr) exigem o Bearer token; o browser
  // não o consegue enviar num <img>, por isso o backend vai buscá-las.
  async getCdnImage(
    accessToken: string,
    url: string,
  ): Promise<{ data: Buffer; contentType: string }> {
    try {
      const response = await firstValueFrom(
        this.http.get<ArrayBuffer>(url, {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
          responseType: 'arraybuffer',
          timeout: 10_000,
          maxRedirects: 0,
        }),
      );

      return {
        data: Buffer.from(response.data),
        contentType: String(response.headers['content-type'] ?? 'image/jpeg'),
      };
    } catch (error) {
      if (error instanceof AxiosError) {
        throw new NotFoundException('Foto não disponível no Intra.');
      }

      throw error;
    }
  }

  async getCursusUsersByIds(
    accessToken: string,
    cursusId: number,
    userIds: number[],
    activeOnly = true,
  ) {
    const apiUrl = this.config.getOrThrow<string>('oauth.baseUrl');

    const response = await firstValueFrom(
      this.http.get<IntraCursusUser[]>(
        `${apiUrl}/v2/cursus/${cursusId}/cursus_users`,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
          params: {
            'filter[user_id]': userIds.join(','),
            'filter[campus_id]': 68,
            // Sem o filtro, também vêm os alunos que já saíram do cursus
            ...(activeOnly && { 'filter[active]': true }),
            'page[number]': 1,
            'page[size]': 100,
          },
        },
      ),
    );

    return {
      data: response.data,
      headers: response.headers,
    };
  }
}
