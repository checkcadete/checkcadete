// ---------------------------------------------------------------------------
// Texto dos erros de autenticação.
//
// Partilhado entre o ecrã de login (`/`) e a página de erro (`/auth/error`),
// para onde o backend redirecciona quando recusa o acesso. Ter isto num só
// sítio evita que os dois ecrãs expliquem o mesmo problema de maneiras
// diferentes.
// ---------------------------------------------------------------------------

export interface AuthErrorDetails {
  title: string;
  message: string;
  /** O que a pessoa pode fazer a seguir, mostrado na página de erro. */
  hint?: string;
}

export const AUTH_ERRORS: Record<string, AuthErrorDetails> = {
  forbidden: {
    title: "Esta conta não tem acesso ao painel",
    message:
      "O painel administrativo é exclusivo para membros staff. Entre com uma conta staff/admin da 42. Se a conta de estudante continuar selecionada, saia do Intra ou use uma janela anónima.",
    hint: "Se acha que devia ter acesso, peça a um administrador para rever o seu papel na plataforma.",
  },
  auth: {
    title: "Não foi possível concluir a autenticação",
    message: "Tente novamente. Se o problema persistir, contacte um administrador.",
    hint: "Ligações de login expiram depois de alguns minutos — voltar a começar costuma resolver.",
  },
  session_expired: {
    title: "Sessão expirada",
    message:
      "A sua sessão expirou por tempo limite. Por favor, autentique-se novamente com a sua conta da 42.",
    hint: "As credenciais de acesso são renovadas periodicamente por motivos de segurança.",
  },
};

/** Código desconhecido cai no erro genérico, em vez de num ecrã vazio. */
export function authErrorDetails(code: string | string[] | undefined): AuthErrorDetails {
  const chave = Array.isArray(code) ? code[0] : code;
  return (chave && AUTH_ERRORS[chave]) || AUTH_ERRORS.auth;
}

/**
 * Limpa o `message` que o backend anexa ao URL antes de o mostrar.
 *
 * Qualquer pessoa pode montar um link para `/auth/error?message=...`, por isso
 * este texto é tratado como não confiável: aparece só como detalhe técnico
 * secundário, nunca como a explicação principal, e é limitado em tamanho e
 * despido de caracteres de controlo. O React já escapa o HTML.
 */
export function sanitizeBackendMessage(raw: string | string[] | undefined): string | null {
  const valor = Array.isArray(raw) ? raw[0] : raw;
  if (!valor) return null;

  const limpo = valor
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!limpo) return null;
  return limpo.length > 200 ? `${limpo.slice(0, 200)}…` : limpo;
}
