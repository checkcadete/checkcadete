import {
  Controller,
  Get,
  Post,
  UseGuards,
  Res,
  Query,
  Req,
  HttpException,
  Logger,
} from '@nestjs/common';

import type { Request, Response } from 'express';
import { ConfigService } from '@nestjs/config';

import { AuthService, LoginIntent } from './auth.service';
import { LoginErrorCode, LoginRejectedException } from './auth.errors';
import { CurrentUser } from './decorators/current-user.decorator';
import { JwtAuthGuard } from '../jwt/guards/jwt-auth.guard';
import { RefreshJwtAuthGuard } from '../jwt/guards/refresh-jwt-auth.guard';
import {
  AuthMeResponseDto,
  AuthRefreshResponseDto,
} from './dto/auth-response.dto';
import {
  ApiCookieAuth, // Indica que o endpoint requer autenticação via cookie, permitindo que o Swagger gere a documentação adequada para endpoints protegidos por autenticação baseada em cookies.
  ApiNoContentResponse, // Documenta a resposta HTTP 204 (No Content) para indicar que a operação foi bem-sucedida, mas não há conteúdo adicional a ser retornado na resposta. Isso é útil para endpoints que realizam ações sem retornar dados, como logout ou exclusão de recursos.
  ApiOkResponse, // Documenta a resposta HTTP 200 (OK) para indicar que a operação foi bem-sucedida e que o recurso solicitado foi retornado com sucesso. Isso ajuda a informar aos desenvolvedores que o endpoint retornará dados válidos quando a solicitação for bem-sucedida.
  ApiOperation, // Documenta a operação do endpoint, permitindo que os desenvolvedores forneçam uma descrição detalhada do que o endpoint faz, quais parâmetros ele aceita e quais respostas ele retorna. Isso ajuda a melhorar a compreensão do endpoint na documentação gerada pelo Swagger.
  ApiQuery, // Documenta os parâmetros de consulta (query parameters) aceitos pelo endpoint, permitindo que os desenvolvedores forneçam informações sobre quais parâmetros podem ser usados na solicitação e como eles afetam o comportamento do endpoint. Isso ajuda a melhorar a compreensão dos parâmetros de consulta na documentação gerada pelo Swagger.
  ApiResponse, // Documenta a resposta do endpoint, permitindo que os desenvolvedores forneçam informações sobre o status da resposta, o tipo de conteúdo retornado e quaisquer mensagens adicionais. Isso ajuda a melhorar a compreensão das respostas do endpoint na documentação gerada pelo Swagger.
  ApiTags, // Agrupa os endpoints relacionados sob uma tag específica na documentação do Swagger, permitindo que os desenvolvedores naveguem facilmente pelos endpoints relacionados a um determinado recurso ou funcionalidade. Isso ajuda a organizar a documentação e melhorar a experiência do usuário ao explorar a API.
  ApiUnauthorizedResponse, // Documenta a resposta HTTP 401 (Unauthorized) para indicar que o usuário não está autenticado ou que as credenciais fornecidas são inválidas. Isso ajuda a informar aos desenvolvedores que tentarem acessar o endpoint sem autenticação adequada que eles receberão um erro 401.
} from '@nestjs/swagger';

@ApiTags('Autenticação') // Define a tag para o Swagger, agrupando os endpoints relacionados à autenticação sob o título "Autenticação" na documentação da API.
@Controller('auth')
export class AuthController {
  private readonly logger = new Logger(AuthController.name);

  constructor(
    private readonly authService: AuthService,
    private readonly config: ConfigService,
  ) {}

  // O endpoint `login` inicia o fluxo de login para a aplicação. Ele gera um estado OAuth assinado usando JWT, que inclui a intenção de login como 'app', e redireciona o usuário para a URL de autorização do Intra. O estado gerado é armazenado em um cookie HTTP-only para validação posterior durante o callback OAuth.
  @Get('login')
  @ApiOperation({
    operationId: 'login',
    summary: 'Inicia o login pelo Intra',
    description:
      'Abre o fluxo OAuth do Intra. Teste abrindo esta rota diretamente no navegador; o callback define os cookies HTTP-only.',
  })
  @ApiResponse({ status: 302, description: 'Redireciona para o Intra.' })
  login(@Res() response: Response) {
    const { state, authorizationUrl } = this.authService.login();
    this.setOAuthStateCookie(response, state);

    return response.redirect(authorizationUrl);
  }

  // O endpoint `adminLogin` inicia o fluxo de login para o painel administrativo. Ele gera um estado OAuth assinado usando JWT, que inclui a intenção de login como 'admin', e redireciona o usuário para a URL de autorização do Intra. Apenas contas STAFF/ADMIN e super admins (SUPER_ADMINS) podem concluir este fluxo; os restantes são redireccionados para /auth/error?error=forbidden no painel.
  @Get('admin/login')
  @ApiOperation({
    operationId: 'adminLogin',
    summary: 'Inicia o login do painel administrativo',
    description:
      'Somente contas STAFF/ADMIN e super admins concluem este fluxo. Os restantes são redireccionados para {ADMIN_FRONTEND_URL}/auth/error?error=forbidden.',
  })
  @ApiResponse({ status: 302, description: 'Redireciona para o Intra.' })
  adminLogin(@Res() response: Response) {
    const { state, authorizationUrl } = this.authService.login('admin');
    this.setOAuthStateCookie(response, state);

    return response.redirect(authorizationUrl);
  }

  @Get('intra/callback')
  @ApiOperation({
    operationId: 'oauthCallback',
    summary: 'Callback OAuth do Intra',
  })
  @ApiQuery({
    name: 'code',
    required: false,
    description: 'Código OAuth de uso único recebido do Intra.',
  })
  @ApiQuery({
    name: 'state',
    required: false,
    description: 'Estado OAuth assinado e validado contra cookie.',
  })
  @ApiQuery({
    name: 'error',
    required: false,
    description:
      'Erro OAuth devolvido pelo Intra (ex.: access_denied quando a pessoa recusa).',
  })
  @ApiResponse({
    status: 302, // Indica que a resposta é um redirecionamento HTTP, informando ao cliente que ele deve fazer uma nova requisição para a URL especificada no cabeçalho "Location" da resposta.
    description:
      'Sucesso: cria a sessão, define os cookies e redirecciona para {frontend}/auth/callback. ' +
      'Em qualquer falha redirecciona para o frontend da intenção do login com ?error=<código>: ' +
      'admin → {ADMIN_FRONTEND_URL}/auth/error, app → {APP_FRONTEND_URL}/. ' +
      'Códigos: auth (state/code inválido, expirado ou já usado), cancelled (autorização recusada no Intra), ' +
      'forbidden (sem acesso ao painel), blocked (conta bloqueada), server (erro inesperado).',
  })
  async callback(
    @Query('code') code: string | undefined,
    @Query('state') state: string | undefined,
    @Query('error') oauthError: string | undefined,
    @Req() request: Request,
    @Res() res: Response,
  ) {
    const storedState: string | undefined = request.cookies?.oauth_state;

    // Garante que o cookie do state é limpo em qualquer desfecho (sucesso ou falha)
    this.clearOAuthStateCookie(res);

    // A pessoa recusou (ou o Intra falhou) antes de haver código para trocar
    if (oauthError) {
      this.logger.warn(
        `Callback OAuth com erro do Intra: ${oauthError.slice(0, 100)}`,
      );
      return res.redirect(
        this.frontendErrorUrl(
          this.authService.intentHint(state, storedState),
          oauthError === 'access_denied' ? 'cancelled' : 'auth',
        ),
      );
    }

    try {
      const { accessToken, refreshToken, intent } =
        await this.authService.callback(code, state, storedState);

      this.setAuthCookies(res, accessToken, refreshToken);
      return res.redirect(this.frontendCallbackUrl(intent));
    } catch (error) {
      const errorCode = this.loginErrorCode(error);
      const detail = this.describeError(error);

      // O frontend só recebe o código; o motivo real fica nos logs
      if (errorCode === 'server') {
        this.logger.error(
          `Falha inesperada no callback OAuth: ${detail}`,
          error instanceof Error ? error.stack : undefined,
        );
      } else {
        this.logger.warn(`Login recusado (${errorCode}): ${detail}`);
      }

      return res.redirect(
        this.frontendErrorUrl(
          this.authService.intentHint(state, storedState),
          errorCode,
        ),
      );
    }
  }

  @Post('refresh')
  @UseGuards(RefreshJwtAuthGuard)
  @ApiOperation({ operationId: 'refreshSession', summary: 'Renova a sessão' })
  @ApiCookieAuth('refreshTokenCookie')
  @ApiOkResponse({
    description: 'Rotaciona refresh token e define novos cookies.',
    type: AuthRefreshResponseDto,
  })
  @ApiUnauthorizedResponse({
    description: 'Refresh token ausente, inválido, expirado ou revogado.',
  })
  async refresh(
    @CurrentUser() user: { id: string; role: string },
    @Res() res: Response,
  ) {
    const { accessToken, refreshToken } = await this.authService.refresh(user);
    this.setAuthCookies(res, accessToken, refreshToken);

    return res.json({ user });
  }

  @Post('logout')
  @ApiOperation({ operationId: 'logout', summary: 'Encerra a sessão actual' })
  @ApiNoContentResponse({
    description: 'Revoga o refresh token e remove os cookies.',
  })
  async logout(@Req() request: Request, @Res() res: Response) {
    await this.authService.logout(request.cookies?.refresh_token);
    this.clearAuthCookies(res);

    // Retorna uma resposta HTTP 204 (No Content) para indicar que a operação de logout foi bem-sucedida, sem fornecer conteúdo adicional na resposta.
    return res.status(204).send();
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({
    operationId: 'getAuthenticatedUser',
    summary: 'Obtém o utilizador autenticado',
  })
  @ApiCookieAuth('accessTokenCookie')
  @ApiOkResponse({
    description: 'Dados do utilizador autenticado.',
    type: AuthMeResponseDto,
  })
  @ApiUnauthorizedResponse({
    description: 'Access token ausente, inválido ou expirado.',
  })
  me(@CurrentUser() user: unknown) {
    return { user };
  }

  /** Opções comuns a todos os cookies de sessão (domínio e HTTPS vêm do ambiente). */
  private cookieOptions(maxAge?: number) {
    return {
      httpOnly: true, // Inacessível a JavaScript no browser (protege contra XSS)
      secure: this.config.get<boolean>('cookies.secure') ?? false, // Só por HTTPS quando COOKIE_SECURE=true
      sameSite: 'lax' as const, // Enviado em navegação de topo, não em pedidos de terceiros (CSRF)
      domain: this.config.get<string>('cookies.domain'), // Domínio pai partilhado pelo app e pelo admin
      path: '/',
      ...(maxAge !== undefined ? { maxAge } : {}),
    };
  }

  private setAuthCookies(
    res: Response,
    accessToken: string,
    refreshToken: string,
  ) {
    res.cookie('access_token', accessToken, this.cookieOptions(15 * 60 * 1000)); // 15 minutos
    res.cookie(
      'refresh_token',
      refreshToken,
      this.cookieOptions(30 * 24 * 60 * 60 * 1000),
    ); // 30 dias
  }

  // Para apagar um cookie é preciso repetir o mesmo domínio e caminho com que foi criado.
  private clearOAuthStateCookie(res: Response) {
    res.clearCookie('oauth_state', this.cookieOptions());
  }

  private clearAuthCookies(res: Response) {
    res.clearCookie('access_token', this.cookieOptions());
    res.clearCookie('refresh_token', this.cookieOptions());
    this.clearOAuthStateCookie(res);
  }

  private setOAuthStateCookie(res: Response, state: string) {
    // Guarda o "state" do OAuth para validar a resposta da Intra no callback (protecção CSRF).
    res.cookie('oauth_state', state, this.cookieOptions(10 * 60 * 1000));
  }

  /** Texto para os logs; inclui o corpo das HttpException (ex.: resposta do Intra ao trocar o código). */
  private describeError(error: unknown): string {
    if (error instanceof HttpException) {
      const body = error.getResponse();
      const text = typeof body === 'string' ? body : JSON.stringify(body);
      return `${error.getStatus()} ${text}`.slice(0, 500);
    }
    return error instanceof Error ? error.message : String(error);
  }

  /** Traduz a excepção do callback no código que o frontend sabe explicar. */
  private loginErrorCode(error: unknown): LoginErrorCode {
    if (error instanceof LoginRejectedException) {
      return error.code;
    }

    if (error instanceof HttpException) {
      const status = error.getStatus();
      if (status === 403) return 'forbidden';
      // 400/401/404: state/code inválido ou expirado, código já usado, perfil Intra indisponível
      if (status < 500) return 'auth';
    }

    return 'server';
  }

  /**
   * Destino das falhas de login: o admin tem a página /auth/error; o app mostra o erro no
   * ecrã inicial. Usa o URL do app se ADMIN_FRONTEND_URL não estiver definido, para nunca
   * deixar a pessoa num JSON da API.
   */
  private frontendErrorUrl(
    intent: LoginIntent,
    errorCode: LoginErrorCode,
  ): string {
    const adminUrl = this.config.get<string>('app.adminFrontendUrl');
    const appUrl = this.config.getOrThrow<string>('app.frontendUrl');

    const url =
      intent === 'admin' && adminUrl
        ? new URL('/auth/error', adminUrl)
        : new URL('/', appUrl);
    url.searchParams.set('error', errorCode);
    return url.toString();
  }

  private frontendCallbackUrl(intent: LoginIntent): string {
    // Determina a URL de callback do frontend com base na intenção de login (app ou admin). A URL é construída usando a configuração apropriada do frontend definida no arquivo de configuração da aplicação. Esta URL é usada para redirecionar o usuário após o login bem-sucedido, levando-o de volta à interface do usuário correta (aplicativo ou painel administrativo).
    const configKey =
      intent === 'admin' ? 'app.adminFrontendUrl' : 'app.frontendUrl';
    const frontendUrl = this.config.getOrThrow<string>(configKey);
    return new URL('/auth/callback', frontendUrl).toString();
  }
}
