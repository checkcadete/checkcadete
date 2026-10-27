"use client";

import { useEffect } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useAuth } from "@/shared/hooks/useAuth";
import { useI18n } from "@/shared/i18n/I18nProvider";

import symbolCyan from "@/assets/images/symbol-cyan.png";
import symbolWhite from "@/assets/images/symbol-white.png";

export default function AuthCallbackPage() {
  const router = useRouter();
  const { refetchUser } = useAuth();
  const { t } = useI18n();

  useEffect(() => {
    async function handleAuth() {
      try {
        // Pequeno atraso para suavizar a transição visual
        await new Promise((resolve) => setTimeout(resolve, 800));
        await refetchUser();
        router.replace("/cadet");
      } catch {
        router.replace("/");
      }
    }

    handleAuth();
  }, [refetchUser, router]);

  return (
    <div className="relative min-h-dvh w-full bg-purple overflow-hidden flex flex-col justify-between p-6 lg:p-12">
      {/* Trilho visual animado da marca 42 */}
      <div className="chevron-track" aria-hidden="true">
        <span>›</span><span>›</span><span>›</span><span>›</span><span>›</span>
        <span>›</span><span>›</span><span>›</span><span>›</span><span>›</span>
        <span>›</span><span>›</span><span>›</span><span>›</span><span>›</span>
        <span>›</span><span>›</span><span>›</span><span>›</span><span>›</span>
      </div>

      {/* Marca d'água de fundo com o símbolo oficial */}
      <div className="absolute -right-16 -bottom-16 w-96 h-96 opacity-10 pointer-events-none select-none">
        <Image
          src={symbolWhite}
          alt=""
          priority
          className="w-full h-full object-contain"
        />
      </div>

      {/* Header superior com logo */}
      <header className="relative z-10">
        <Image
          src="/CheckCadete-logotipo-short-white.png"
          alt="Logo CheckCadete 42"
          width={120}
          height={40}
          priority
          className="w-28 h-auto object-contain"
        />
      </header>

      {/* Conteúdo Central — Loading Estilizado */}
      <main className="relative z-10 my-auto flex flex-col items-center justify-center text-center px-4">
        {/* Símbolo animado com efeito pulse e spinner em redor */}
        <div className="relative flex items-center justify-center mb-8">
          <div className="absolute w-24 h-24 rounded-full border-2 border-turquoise/30 border-t-turquoise animate-spin" />
          <div className="w-16 h-16 rounded-2xl bg-white/10 backdrop-blur-md flex items-center justify-center p-3 shadow-xl border border-white/10 animate-pulse">
            <Image
              src={symbolCyan}
              alt={t("Símbolo 42")}
              width={40}
              height={40}
              className="w-full h-full object-contain"
            />
          </div>
        </div>

        <h1 className="font-heading font-black uppercase text-3xl sm:text-4xl text-white tracking-wide">
          Check<span className="text-turquoise">Cadete</span>
        </h1>

        <p className="font-mono text-xs sm:text-sm text-white/80 max-w-sm mt-3 leading-relaxed">
          &gt; {t("A validar credenciais com a Intra 42...")}
        </p>

        {/* Indicador de progresso */}
        <div className="mt-6 flex items-center gap-1.5 font-mono text-[11px] text-turquoise/90 uppercase tracking-widest">
          <span className="w-1.5 h-1.5 rounded-full bg-turquoise animate-ping" />
          {t("A carregar a tua sessão")}
        </div>
      </main>

      {/* Footer consistente com a marca */}
      <footer className="relative z-10 text-center font-mono text-[10px] text-white/40 uppercase tracking-widest">
        42 Luanda &bull; Peer-to-Peer Learning
      </footer>
    </div>
  );
}
