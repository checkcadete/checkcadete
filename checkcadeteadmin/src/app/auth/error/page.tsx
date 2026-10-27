import Link from "next/link";
import type { Metadata } from "next";

import { Icon } from "@/components/ui/Icon";
import { authErrorDetails, sanitizeBackendMessage } from "@/lib/auth/errors";

export const metadata: Metadata = {
  title: "Acesso negado",
  // Um ecrã de erro de sessão não tem nada que fazer num motor de busca.
  robots: { index: false, follow: false },
};

export interface AuthErrorPageProps {
  searchParams: Promise<{ error?: string | string[]; message?: string | string[] }>;
}

/**
 * Destino do redireccionamento do backend quando o login é recusado.
 *
 * O `auth.controller.ts` do backend manda
 * `{ADMIN_FRONTEND_URL}/auth/error?error=forbidden&message=<motivo>`
 * quando uma conta sem permissão tenta entrar no painel.
 *
 * Ao contrário de `/auth/callback`, esta rota **não** reencaminha para o login:
 * mostra o motivo e deixa a pessoa decidir. Um redireccionamento imediato
 * fazia o ecrã de login piscar com um aviso que ninguém chegava a ler.
 */
export default async function AuthErrorPage({ searchParams }: AuthErrorPageProps) {
  const { error, message } = await searchParams;

  const detalhes = authErrorDetails(error);
  const detalheDoServidor = sanitizeBackendMessage(message);

  return (
    <div
      className="relative flex min-h-screen items-center justify-center overflow-hidden select-none"
      style={{ background: "linear-gradient(160deg, #1B0B3F 0%, #3B1590 55%, #1B0B3F 100%)" }}
    >
      {/* Faixa tracejada diagonal no topo — assinatura do site 42 Luanda */}
      <div
        className="absolute top-0 right-0 left-0 z-20 h-2"
        style={{
          backgroundImage:
            "repeating-linear-gradient(-45deg, #14E8C4 0px, #14E8C4 10px, transparent 10px, transparent 20px, #FFFFFF 20px, #FFFFFF 24px, transparent 24px, transparent 34px)",
        }}
      />

      {/* Bloco diagonal sólido de fundo */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "linear-gradient(115deg, transparent 45%, #5B21C4 45%, #5B21C4 62%, transparent 62%)",
          opacity: 0.5,
        }}
      />

      {/* Grelha de pontos subtil */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.07]"
        style={{
          backgroundImage: "radial-gradient(currentColor 1px, transparent 1px)",
          backgroundSize: "28px 28px",
          color: "#FFFFFF",
        }}
      />

      {/* Marca-d'água chevron gigante (referência ao "42") */}
      <svg
        className="pointer-events-none absolute -right-24 -bottom-32 z-0 h-[34rem] w-[34rem] opacity-20 sm:-right-16"
        viewBox="0 0 400 400"
        fill="none"
        aria-hidden="true"
      >
        <path d="M40 40 L200 200 L40 360" stroke="#14E8C4" strokeWidth="26" />
        <path d="M160 40 L320 200 L160 360" stroke="#FFFFFF" strokeWidth="26" />
      </svg>

      {/* Halo — vermelho em vez do turquesa do login, porque isto é um travão */}
      <div className="pointer-events-none absolute top-1/2 left-1/2 h-[36rem] w-[36rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#EF4444] opacity-[0.10] blur-[120px]" />

      <main
        className="relative z-10 w-[92%] max-w-[460px] bg-white p-8 text-center shadow-2xl sm:p-12"
        style={{ clipPath: "polygon(0 0, calc(100% - 28px) 0, 100% 28px, 100% 100%, 0 100%)" }}
      >
        {/* Barra lateral vermelha (accent do estado de erro) */}
        <div className="absolute top-0 bottom-0 left-0 w-1.5 bg-[#EF4444]" />

        <div className="mb-8 flex justify-center">
          <div
            className="flex items-center justify-center p-4 shadow-lg"
            style={{ background: "linear-gradient(135deg, #5B21C4 0%, #EF4444 100%)" }}
          >
            <Icon
              name="ShieldAlert"
              size="xl"
              className="text-white"
              ariaLabel="Ícone de acesso negado"
            />
          </div>
        </div>

        <div className="mb-3 flex justify-center">
          <span className="text-xs font-extrabold tracking-[0.2em] text-[#5B21C4] uppercase">
            <span className="text-[#EF4444]">_</span>Acesso negado
          </span>
        </div>

        <div className="mb-8 space-y-3">
          <h1 className="text-2xl leading-[1.15] font-black tracking-tight text-[#1B0B3F] uppercase sm:text-3xl">
            {detalhes.title}
          </h1>
          <p className="text-sm leading-relaxed text-[#4B3A78]">{detalhes.message}</p>
        </div>

        {/* Motivo devolvido pelo backend. Fica em segundo plano e identificado
            como vindo do servidor: o texto chega pelo URL e não é de confiar
            como explicação principal. */}
        {detalheDoServidor && (
          <div
            className="mb-6 border border-[#E5E1EF] bg-[#F7F5FB] px-4 py-3 text-left"
            role="note"
          >
            <p className="text-[10px] font-extrabold tracking-[0.12em] text-[#9186B3] uppercase">
              Resposta do servidor
            </p>
            <p className="mt-1 text-xs leading-relaxed font-medium break-words text-[#4B3A78]">
              {detalheDoServidor}
            </p>
          </div>
        )}

        <div className="mx-auto mb-8 h-[3px] w-16 bg-[#EF4444]" />

        <Link
          href="/"
          className="flex w-full transform items-center justify-center gap-2 bg-[#1B0B3F] px-6 py-4 text-sm font-extrabold tracking-[0.08em] text-white uppercase shadow-md transition-all duration-300 hover:-translate-y-1 hover:bg-[#5B21C4] hover:shadow-xl active:scale-95"
        >
          <Icon name="ArrowLeft" size="md" />
          Voltar ao login
        </Link>

        {detalhes.hint && (
          <p className="mt-6 text-[11px] leading-relaxed text-[#9186B3]">{detalhes.hint}</p>
        )}

        <p className="mt-6 text-[11px] tracking-wide text-[#9186B3] uppercase">
          42 Network <span className="text-[#14E8C4]">•</span> Luanda, Angola
        </p>
      </main>
    </div>
  );
}
