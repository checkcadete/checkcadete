// ---------------------------------------------------------------------------
// Texto dos erros de autenticação.
//
// Partilhado entre o ecrã de login (`/`) e a página de erro (`/auth/error`),
// para onde o backend redirecciona quando recusa o acesso. Ter isto num só
// sítio evita que os dois ecrãs expliquem o mesmo problema de maneiras
// diferentes.
// ---------------------------------------------------------------------------

export interface AuthErrorDetails {
  /** Etiqueta curta acima do título ("Acesso negado", "Erro de autenticação"…). */
  label: string;
  title: string;
  message: string;
  /** O que a pessoa pode fazer a seguir, mostrado na página de erro. */
  hint?: string;
}

/**
 * Um código por desfecho do callback OAuth da API (`auth.errors.ts` → LoginErrorCode),
 * mais os que o próprio painel usa (`session_expired`). A API só manda o código: o motivo
 * técnico fica nos logs dela.
 */
export const AUTH_ERRORS: Record<string, AuthErrorDetails> = {
  forbidden: {
    label: "Acesso negado",
    title: "Esta conta não tem acesso ao painel",
    message:
      "O painel administrativo é exclusivo para membros staff. Entre com uma conta staff/admin da 42. Se a conta de estudante continuar selecionada, saia do Intra ou use uma janela anónima.",
    hint: "Se acha que devia ter acesso, peça a um administrador para rever o seu papel na plataforma.",
  },
  blocked: {
    label: "Conta bloqueada",
    title: "Esta conta está bloqueada",
    message:
      "O acesso ao CheckCadete foi suspenso para esta conta, por isso não foi possível iniciar sessão.",
    hint: "Se acha que se trata de um engano, contacte a equipa staff do campus.",
  },
  auth: {
    label: "Erro de autenticação",
    title: "Não foi possível concluir a autenticação",
    message:
      "O pedido de login expirou, já tinha sido usado ou não foi aceite pelo Intra. Tente novamente.",
    hint: "Ligações de login expiram depois de alguns minutos — voltar a começar costuma resolver.",
  },
  cancelled: {
    label: "Login cancelado",
    title: "A autorização no Intra foi recusada",
    message:
      "Para entrar no painel é preciso autorizar o CheckCadete na página do Intra da 42.",
    hint: "Volte ao login e escolha “Authorize” quando o Intra pedir confirmação.",
  },
  server: {
    label: "Erro do servidor",
    title: "Ocorreu um erro inesperado",
    message:
      "Não conseguimos concluir o login por um problema do nosso lado. Tente novamente dentro de alguns instantes.",
    hint: "Se o problema persistir, contacte um administrador — o erro ficou registado no servidor.",
  },
  session_expired: {
    label: "Sessão terminada",
    title: "Sessão expirada",
    message:
      "A sua sessão expirou por tempo limite. Por favor, autentique-se novamente com a sua conta da 42.",
    hint: "As credenciais de acesso são renovadas periodicamente por motivos de segurança.",
  },
};

/** Código desconhecido cai no erro genérico, em vez de num ecrã vazio. */
export function authErrorDetails(code: string | string[] | undefined): AuthErrorDetails {
  const chave = Array.isArray(code) ? code[0] : code;
  return (chave && Object.hasOwn(AUTH_ERRORS, chave) ? AUTH_ERRORS[chave] : undefined) ?? AUTH_ERRORS.auth;
}
