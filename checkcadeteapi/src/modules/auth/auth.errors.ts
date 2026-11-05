import { ForbiddenException } from '@nestjs/common';

/**
 * Códigos de erro do login que o callback OAuth envia ao frontend em `?error=<código>`.
 * O admin (/auth/error) e o app traduzem cada código numa mensagem própria; o texto
 * técnico do erro fica só nos logs da API.
 *
 * - `auth`      → state/code inválido, expirado ou já usado, ou falha a falar com o Intra
 * - `cancelled` → a pessoa recusou a autorização no Intra
 * - `forbidden` → conta sem acesso ao painel administrativo
 * - `blocked`   → conta bloqueada manualmente (PATCH /users/:id/block)
 * - `server`    → erro inesperado do nosso lado
 */
export type LoginErrorCode =
  'auth' | 'cancelled' | 'forbidden' | 'blocked' | 'server';

/** Login recusado por regra de negócio (não é falha técnica). */
export class LoginRejectedException extends ForbiddenException {
  constructor(
    readonly code: Extract<LoginErrorCode, 'forbidden' | 'blocked'>,
    message: string,
  ) {
    super(message);
  }
}
