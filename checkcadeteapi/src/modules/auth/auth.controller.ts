import {
  Controller,
  Get,
  Post,
  UseGuards,
  Res,
  Query,
  Req,
  ForbiddenException,
} from '@nestjs/common';

import type { Request, Response } from 'express';
import { ConfigService } from '@nestjs/config';

import { AuthService, LoginIntent } from './auth.service';
import { CurrentUser } from './decorators/current-user.decorator';
import { JwtAuthGuard } from '../jwt/guards/jwt-auth.guard';
import { RefreshJwtAuthGuard } from '../jwt/guards/refresh-jwt-auth.guard';
import { AuthMeResponseDto, AuthRefreshResponseDto } from './dto/auth-response.dto';
import {
  ApiCookieAuth, // Indica que o endpoint requer autenticação via cookie, permitindo que o Swagger gere a documentação adequada para endpoints protegidos por autenticação baseada em cookies.
  ApiForbiddenResponse, // Documenta a resposta HTTP 403 (Forbidden) para indicar que o usuário não tem permissão para acessar o recurso solicitado. Isso ajuda a informar aos desenvolvedores que tentarem acessar o endpoint sem as permissões adequadas que eles receberão um erro 403.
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
  constructor(
    private readonly authService: AuthService,
    private readonly config: ConfigService,
  ) { }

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

  // O endpoint `adminLogin` inicia o fluxo de login para o painel administrativo. Ele gera um estado OAuth assinado usando JWT, que inclui a intenção de login como 'admin', e redireciona o usuário para a URL de autorização do Intra. Apenas contas STAFF/ADMIN e super admins (SUPER_ADMINS) podem concluir este fluxo; os restantes estudantes recebem um erro 403 no callback.
  @Get('admin/login')
  @ApiOperation({
    operationId: 'adminLogin',
    summary: 'Inicia o login do painel administrativo',
    description:
      'Somente contas STAFF/ADMIN e super admins concluem este fluxo. Estudantes recebem 403 no callback.',
  })
  @ApiResponse({ status: 302, description: 'Redireciona para o Intra.' })
  adminLogin(@Res() response: Response) {
    const { state, authorizationUrl } = this.authService.login('admin');
    this.setOAuthStateCookie(response, state);

    return response.redirect(authorizationUrl);
  }

  @Get('intra/callback')
  @ApiOperation({ operationId: 'oauthCallback', summary: 'Callback OAuth do Intra' })
  @ApiQuery({
    name: 'code',
    description: 'Código OAuth de uso único recebido do Intra.',
  })
  @ApiQuery({
    name: 'state',
    description: 'Estado OAuth assinado e validado contra cookie.',
  })
  @ApiResponse({
    status: 302, // Indica que a resposta é um redirecionamento HTTP, informando ao cliente que ele deve fazer uma nova requisição para a URL especificada no cabeçalho "Location" da resposta.
    description:
      'Cria a sessão, define os cookies e redireciona para o frontend.',
  })
  @ApiUnauthorizedResponse({
    description: 'Código OAuth inválido, expirado ou já utilizado.',
  })
  @ApiForbiddenResponse({
    description: 'Conta estudante (que não é super admin) tentou entrar no painel administrativo.',
  })
  async callback(
    @Query('code') code: string,
    @Query('state') state: string,
    @Req() request: Request,
    @Res() res: Response,
  ) {
    try {
      const { accessToken, refreshToken, user, intent } =
        await this.authService.callback(
          code,
          state,
          request.cookies?.oauth_state,
        );

      this.setAuthCookies(res, accessToken, refreshToken);
      res.clearCookie('oauth_state');
      return res.redirect(this.frontendCallbackUrl(intent));
    } catch (error) {
      // Garante que o cookie é limpo mesmo se o login falhar
      res.clearCookie('oauth_state');

      // Se for o erro específico de Staff ou qualquer ForbiddenException
      if (error instanceof ForbiddenException) {
        const errorDescription = encodeURIComponent(error.message);

        const configKey = 'app.adminFrontendUrl';
        const frontendUrl = this.config.getOrThrow<string>(configKey);

        // Redireciona para uma rota de erro no teu Frontend Next.js
        // Exemplo: https://meufrontend.com...
        const frontendErrorUrl = `${frontendUrl}/auth/error?error=forbidden&message=${errorDescription}`;
        return res.redirect(frontendErrorUrl);
      }

      // Se for outro tipo de erro, apenas lança o erro para ser tratado pelo NestJS
      throw error;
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
  @ApiOperation({ operationId: 'getAuthenticatedUser', summary: 'Obtém o utilizador autenticado' })
  @ApiCookieAuth('accessTokenCookie')
  @ApiOkResponse({ description: 'Dados do utilizador autenticado.', type: AuthMeResponseDto })
  @ApiUnauthorizedResponse({
    description: 'Access token ausente, inválido ou expirado.',
  })
  me(@CurrentUser() user: unknown) {
    return { user };
  }

  private setAuthCookies(
    res: Response,
    accessToken: string,
    refreshToken: string,
  ) {
    res.cookie('access_token', accessToken, {
      httpOnly: true, // Garante que o cookie não seja acessível via JavaScript no lado do cliente, aumentando a segurança contra ataques XSS (Cross-Site Scripting)
      secure: false, // Define se o cookie deve ser enviado apenas em conexões HTTPS. Em produção, deve ser true para maior segurança.
      sameSite: 'lax', // Define a política SameSite para o cookie, ajudando a proteger contra ataques CSRF (Cross-Site Request Forgery). 'lax' permite que o cookie seja enviado em requisições de navegação de nível superior, mas não em requisições de terceiros.
      maxAge: 15 * 60 * 1000, // Define o tempo de vida do cookie em milissegundos (15 minutos neste caso). Após esse período, o cookie expira e não será mais enviado pelo navegador.
    });

    res.cookie('refresh_token', refreshToken, {
      httpOnly: true,
      secure: false,
      sameSite: 'lax',
      maxAge: 30 * 24 * 60 * 60 * 1000, // 30 dias em milissegundos
    });
  }

  private clearAuthCookies(res: Response) {
    res.clearCookie('access_token');
    res.clearCookie('refresh_token');
    res.clearCookie('oauth_state');
  }

  private setOAuthStateCookie(res: Response, state: string) {
    // Define um cookie chamado 'oauth_state' para armazenar o estado OAuth gerado durante o login. Este cookie é usado para validar a resposta do Intra durante o callback OAuth, garantindo que a solicitação seja legítima e protegendo contra ataques de falsificação de solicitação entre sites (CSRF).
    res.cookie('oauth_state', state, {
      httpOnly: true,
      secure: false,
      sameSite: 'lax',
      maxAge: 10 * 60 * 1000,
    });
  }

  private frontendCallbackUrl(intent: LoginIntent): string {
    // Determina a URL de callback do frontend com base na intenção de login (app ou admin). A URL é construída usando a configuração apropriada do frontend definida no arquivo de configuração da aplicação. Esta URL é usada para redirecionar o usuário após o login bem-sucedido, levando-o de volta à interface do usuário correta (aplicativo ou painel administrativo).
    const configKey =
      intent === 'admin' ? 'app.adminFrontendUrl' : 'app.frontendUrl';
    const frontendUrl = this.config.getOrThrow<string>(configKey);
    return new URL('/auth/callback', frontendUrl).toString();
  }
}
