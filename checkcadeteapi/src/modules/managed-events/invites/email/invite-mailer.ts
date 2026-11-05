/*
 * Porta (interface) para o envio de convites por email.
 *
 * Ainda não existe nenhum fornecedor de email configurado no projeto.
 * Para ativar o envio basta criar uma implementação de `InviteMailer`
 * (ex.: SMTP, SES, SendGrid) e registá-la no módulo com o token
 * `INVITE_MAILER`, substituindo `NotConfiguredInviteMailer`.
 */

export const INVITE_MAILER = Symbol('INVITE_MAILER');

export interface InviteMailMessage {
  to: string;
  recipientName: string;
  eventName: string;
  /** Mensagem adicional opcional escrita pelo staff. */
  message?: string;
  attachment: {
    filename: string;
    content: Buffer;
    contentType: 'application/pdf';
  };
}

export interface InviteMailer {
  /** Indica se existe um fornecedor de email pronto a enviar. */
  isConfigured(): boolean;

  /** Envia o email. Deve lançar erro se o envio falhar. */
  send(message: InviteMailMessage): Promise<void>;
}

/**
 * Implementação por omissão: nenhum fornecedor configurado.
 * Nunca envia nada e declara-se não configurada, para que a API
 * responda com erro em vez de marcar o convite como enviado.
 */
export class NotConfiguredInviteMailer implements InviteMailer {
  isConfigured(): boolean {
    return false;
  }

  send(): Promise<void> {
    return Promise.reject(new Error('Nenhum fornecedor de email configurado.'));
  }
}
