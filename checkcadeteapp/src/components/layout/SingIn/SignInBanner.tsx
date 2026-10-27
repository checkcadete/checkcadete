"use client";

import React from 'react';
import Image from 'next/image';
import symbolWhite from "@/assets/images/symbol-white.png";
import { useI18n } from "@/shared/i18n/I18nProvider";

export function SignInBanner() {
  const { t } = useI18n();
  return (
    <section className="relative overflow-hidden bg-purple flex flex-col justify-between px-6 py-8 lg:px-8 lg:py-10 lg:w-1/2 flex-1 lg:h-full shrink-0">
      {/* Trilho de chevrons animado — assinatura visual da tela */}
      <div className="chevron-track" aria-hidden="true">
        <span>›</span><span>›</span><span>›</span><span>›</span><span>›</span>
        <span>›</span><span>›</span><span>›</span><span>›</span><span>›</span>
        <span>›</span><span>›</span><span>›</span><span>›</span><span>›</span>
        <span>›</span><span>›</span><span>›</span><span>›</span><span>›</span>
        <span>›</span><span>›</span><span>›</span><span>›</span><span>›</span>
        <span>›</span><span>›</span><span>›</span><span>›</span><span>›</span>
      </div>

      {/* Símbolo 42 grande em marca d'água no fundo */}
      <div className="absolute -right-12 -bottom-12 w-80 h-80 opacity-10 pointer-events-none select-none">
        <Image 
          src={symbolWhite} 
          alt="" 
          priority
          className="w-full h-full object-contain" 
        />
      </div>

      {/* Header Badge com Logo Oficial Completo */}
      <div className="relative z-10">
        <Image 
          src="/CheckCadete-logotipo-short-white.png"
          alt="Logo CheckCadete 42" 
          width={256}
          height={256}
          className="w-28 h-auto object-contain" 
        />
      </div>

      <div className="relative z-10 my-auto py-4">
        <h1 className="font-heading font-black uppercase leading-[0.95] text-white text-[13vw] lg:text-6xl">
          Check
          <br />
          <span className="text-turquoise">Cadete</span>
        </h1>

        <p className="font-mono text-xs text-white/80 max-w-sm mt-4">
          &gt; {t("A tua ferramenta de apoio na 42 Luanda. Refeições, eventos e muito mais.")}
        </p>
      </div>

      <div className="relative z-10 font-mono text-[10px] text-white/40 uppercase tracking-widest">
        42 Luanda &bull; Peer-to-Peer Learning
      </div>
    </section>
  );
}
