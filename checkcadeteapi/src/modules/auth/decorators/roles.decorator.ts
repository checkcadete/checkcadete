import { SetMetadata } from '@nestjs/common';
import { Role } from '../../../../generated/prisma/enums';

// O decorator @Roles é usado para definir quais funções de usuário (roles) têm permissão para acessar um determinado endpoint. Ele é usado em conjunto com o guard RolesGuard para verificar se o usuário autenticado possui as funções necessárias antes de permitir o acesso ao endpoint.
export const ROLES_KEY = 'roles';

// O decorator @Roles é uma função que recebe um ou mais parâmetros do tipo Role (enumeração de funções de usuário) e retorna um decorator que define metadados para o endpoint. Esses metadados são usados pelo guard RolesGuard para verificar se o usuário autenticado possui as funções necessárias antes de permitir o acesso ao endpoint.
export const Roles = (...roles: Role[]) =>
  SetMetadata(ROLES_KEY, roles);