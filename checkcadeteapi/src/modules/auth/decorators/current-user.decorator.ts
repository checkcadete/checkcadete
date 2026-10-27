import { createParamDecorator, ExecutionContext } from '@nestjs/common';

// O decorador personalizado @CurrentUser é usado para extrair o usuário actual do contexto da requisição. Ele acessa o objeto de requisição e retorna a propriedade 'user', que foi previamente definida pelo guardião de autenticação JWT após a validação do token. Isso permite que os manipuladores de rota acessem facilmente as informações do usuário autenticado sem precisar lidar diretamente com a lógica de autenticação.
export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext) =>
    context.switchToHttp().getRequest().user,
);
