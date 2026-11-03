"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Icon } from "@/components/ui/Icon";
import { getAdminLoginUrl } from "@/lib/auth/client";
import { authErrorDetails } from "@/lib/auth/errors";

/**
 * Login Screen - CheckCadete Admin
 * Redesenhado com a identidade visual da 42 Luanda:
 * - Paleta roxo profundo + turquesa vibrante
 * - Cortes diagonais e blocos de cor sólidos (sem glassmorphism)
 * - Faixa "tracejada" diagonal no topo (assinatura visual do site)
 * - Marca-d'água em chevron (referência ao logótipo "42")
 * - Tipografia bold/condensada em maiúsculas, com o padrão "_label"
 */
export default function LoginPage() {
  // O script inline de layout.tsx já garante o tema claro num carregamento
  // directo. Isto cobre a chegada por navegação do lado do cliente — o logout
  // faz router.push("/") e nesse caso o script não volta a correr, pelo que a
  // classe `dark` do backoffice viria agarrada.
  useEffect(() => {
    document.documentElement.classList.remove("dark");
  }, []);

  return (
    <Suspense fallback={null}>
      <LoginPageContent />
    </Suspense>
  );
}

function LoginPageContent() {
  const searchParams = useSearchParams();
  const [isLoading, setIsLoading] = useState(false);

  const errorParam = searchParams.get("error");
  const error = errorParam ? authErrorDetails(errorParam) : null;

  const handleLogin = () => {
    setIsLoading(true);
    window.location.href = getAdminLoginUrl();
  };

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

      {/* Bloco diagonal sólido de fundo (roxo vibrante) */}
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
        className="pointer-events-none absolute -right-24 -bottom-32 z-0 h-136 w-136 opacity-20 sm:-right-16"
        viewBox="0 0 400 400"
        fill="none"
      >
        <path d="M40 40 L200 200 L40 360" stroke="#14E8C4" strokeWidth="26" />
        <path d="M160 40 L320 200 L160 360" stroke="#FFFFFF" strokeWidth="26" />
      </svg>

      {/* Halo de luz turquesa atrás do cartão */}
      <div className="pointer-events-none absolute top-1/2 left-1/2 h-144 w-144 -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand-turquoise opacity-[0.12] blur-[120px]" />

      {/* Cartão principal — corte diagonal no canto, sem blur/glass */}
      <div
        className="relative z-10 w-[92%] max-w-115 bg-white p-8 text-center shadow-2xl sm:p-12"
        style={{ clipPath: "polygon(0 0, calc(100% - 28px) 0, 100% 28px, 100% 100%, 0 100%)" }}
      >
        {/* Barra lateral turquesa (accent) */}
        <div className="absolute top-0 bottom-0 left-0 w-1.5 bg-brand-turquoise" />

        {/* Ícone escudo em bloco sólido roxo→turquesa */}
        <div className="mb-8 flex justify-center">
          <div
            className="flex items-center justify-center p-4 shadow-lg transition-transform duration-300 hover:-translate-y-1"
            style={{ background: "linear-gradient(135deg, #5B21C4 0%, #14E8C4 100%)" }}
          >
            <Icon name="ShieldCheck" size="xl" className="text-white" ariaLabel="Ícone de escudo" />
          </div>
        </div>

        {/* Eyebrow no padrão "_label" do site */}
        <div className="mb-3 flex justify-center">
          <span className="text-xs font-extrabold tracking-[0.2em] text-brand-purple-vibrant uppercase">
            <span className="text-brand-turquoise">_</span>Painel Admin v2.0
          </span>
        </div>

        {/* Título & subtítulo */}
        <div className="mb-9 space-y-2">
          <h1 className="text-2xl leading-[1.05] font-black tracking-tight text-brand-purple uppercase sm:text-3xl md:text-4xl">
            Check
            <br />
            Cadete
          </h1>
          <p className="text-sm leading-relaxed text-[#4B3A78]">
            Autentique-se com sua conta da 42 para acessar o sistema
          </p>
        </div>

        {/* Mensagem de erro (retorno do callback OAuth ou do proxy de autenticação) */}
        {error && (
          <div
            className="mb-6 flex items-start gap-3 border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-3 text-left text-[#B91C1C]"
            role="alert"
          >
            <Icon name="AlertTriangle" size="sm" className="mt-0.5 shrink-0" />
            <div>
              <p className="text-xs font-extrabold uppercase">{error.title}</p>
              <p className="mt-1 text-xs leading-relaxed font-medium">{error.message}</p>
            </div>
          </div>
        )}

        {/* Divisor diagonal fino */}
        <div className="mx-auto mb-8 h-0.75 w-16 bg-brand-turquoise" />

        {/* Botão de login — bloco sólido, cantos vivos, estilo "FAZ ENTER" */}
        <button
          type="button"
          onClick={handleLogin}
          disabled={isLoading}
          className="flex w-full transform cursor-pointer items-center justify-center gap-2 bg-brand-purple px-6 py-4 text-sm font-extrabold tracking-[0.08em] text-white uppercase shadow-md transition-all duration-300 hover:-translate-y-1 hover:bg-brand-purple-vibrant hover:shadow-xl active:scale-95 disabled:pointer-events-none disabled:opacity-70"
        >
          {isLoading ? (
            <Icon name="Loader2" size="md" className="animate-spin" ariaLabel="Entrando" />
          ) : (
            <>
              <Icon name="LogIn" size="md" />
              Entrar com 42 Intra
            </>
          )}
        </button>

        <p className="mt-6 text-[11px] tracking-wide text-[#9186B3] uppercase">
          42 Network <span className="text-brand-turquoise">•</span> Luanda, Angola
        </p>
      </div>
    </div>
  );
}
