"use client";

import Image from 'next/image';
import { useState } from 'react';
import { useAuth } from "@/shared/hooks/useAuth";
import { Button } from "@/components/common/Button";
import symbolPurple from "@/assets/images/symbol-purple.png";
import { PreferenceToggles } from "@/components/common/PreferenceToggles";
import { useI18n } from "@/shared/i18n/I18nProvider";

export function SignInForm() {
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const { t } = useI18n();

  async function handleIntraLogin() {
    setLoading(true);
    try {
      login();
    } catch {
      setLoading(false);
    }
  }

  return (
    <section className="relative flex-1 flex items-center justify-center px-6 py-14 lg:py-0">
      <div className="absolute top-4 right-4 flex items-center gap-2">
        <PreferenceToggles />
      </div>
      <div className="w-full max-w-sm">
        {/* Topo do formulário com o símbolo roxo oficial */}
        <div className="flex items-center gap-3 mb-6">
          <Image
            src={symbolPurple}
            alt={t("Símbolo 42")}
            width={44}
            height={44}
            className="w-11 h-11 object-contain"
          />
          <div>
            <p className="font-heading font-extrabold uppercase text-xs text-purple tracking-wider">
              <span className="text-turquoise">_</span>{t("Acesso")}
            </p>
            <p className="font-mono text-[10px] text-gray uppercase tracking-widest">42 Luanda</p>
          </div>
        </div>

        <h2 className="font-heading font-extrabold uppercase text-2xl text-ink mb-3">
          {t("Bem-vindo ao CheckCadete")}
        </h2>

        <p className="text-sm text-gray leading-relaxed mb-8">
          {t("Usa a tua conta da Intra 42 para acederes ao CheckCadete. Acompanha os eventos, refeições e a tua jornada na 42 Luanda de forma simples e rápida.")}
        </p>

        <Button
          onClick={handleIntraLogin}
          loading={loading}
          loadingText={t("A entrar…")}
        >
          {t("ENTRAR")}
        </Button>

        <p className="mt-4 text-xs text-gray text-center">
          {t("Autenticação segura via")}{" "}
          <span className="font-semibold text-ink">Intra 42</span>
        </p>
      </div>
    </section>
  );
}
