import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import { AppModule } from './app.module';
import { validationExceptionFactory } from './common/validation/validation-exception.factory';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { SchedulerRegistry } from '@nestjs/schedule';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true, // Permite que os DTOs sejam automaticamente transformados para as classes correspondentes, facilitando a validação e o uso dos dados recebidos nas requisições
      whitelist: true, // Remove propriedades não definidas nos DTOs, garantindo que apenas os dados esperados sejam processados e armazenados
      forbidNonWhitelisted: true, // Gera um erro caso propriedades não definidas nos DTOs sejam enviadas, ajudando a evitar dados inesperados ou maliciosos
      exceptionFactory: validationExceptionFactory, // Traduz para português as mensagens por omissão do class-validator
    }),
  );
  app.use(cookieParser()); // Adiciona o middleware cookie-parser para lidar com cookies nas requisições
  app.enableCors({
    origin: [
      // Permite que o frontend da aplicação e o painel administrativo façam requisições para a API, mesmo estando em domínios diferentes. As URLs dos frontends são definidas nas variáveis de ambiente APP_FRONTEND_URL e ADMIN_FRONTEND_URL.
      process.env.APP_FRONTEND_URL,
      process.env.ADMIN_FRONTEND_URL,
    ].filter((origin): origin is string => Boolean(origin)),
    credentials: true, // Permite que cookies sejam enviados em requisições cross-origin, necessário para autenticação baseada em cookies
  });
  app.setGlobalPrefix('/api/v1'); // Todas as rotas terão prefixo /api/v1

  // Configuração do documento Swagger
  const config = new DocumentBuilder()
    .setTitle('API CheckCadete')
    .setDescription(
      'Solução Digital Integrada para Gestão de Presença e Refeições na Escola 42 luanda',
    )
    .setContact(
      'António Teca',
      'https://github.com/antoniotecadev',
      'antonioteca@hotmail.com',
    ) // Informações de contato do desenvolvedor
    .setVersion('1.0')
    .addCookieAuth('access_token', undefined, 'accessTokenCookie') // Adiciona autenticação via cookie para o Swagger, permitindo que o token de acesso seja enviado em requisições autenticadas
    .addCookieAuth('refresh_token', undefined, 'refreshTokenCookie') // Adiciona autenticação via cookie para o Swagger, permitindo que o token de actualização seja enviado em requisições autenticadas
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('docs', app, document, {
    useGlobalPrefix: true, // Permite que o Swagger use o prefixo global definido anteriormente (/api/v1) para todas as rotas documentadas
    swaggerOptions: {
      persistAuthorization: true, // Permite que a autorização seja persistida entre as sessões do Swagger, evitando que o usuário precise se autenticar novamente ao actualizar a página
      withCredentials: true, // Permite que cookies sejam enviados em requisições do Swagger, necessário para autenticação baseada em cookies
    },
  });

  await app.listen(process.env.PORT ?? 3000); // Inicia o servidor na porta definida na variável de ambiente PORT ou na porta 3000 por padrão

  // Exibe os cron jobs registrados no container do NestJS
  const schedulerRegistry = app.get(SchedulerRegistry);
  const cronJobs = schedulerRegistry.getCronJobs();
  console.log('JOBS NO CONTAINER DO NEST:', Array.from(cronJobs.keys()));
}
bootstrap();
