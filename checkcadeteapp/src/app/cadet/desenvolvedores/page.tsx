"use client";

import React from "react";
import { useQuery } from "@tanstack/react-query";
import { Icon } from "@/components/common/Icon";
import { customInstance } from "@/shared/api/custom-instance";
import { useI18n } from "@/shared/i18n/I18nProvider";
import { resolveAvatarUrl } from "@/shared/utils/avatar.utils";

interface Developer {
  login: string;
  name: string;
  /** Foto no CDN da Intra; null para quem ainda não entrou na CheckCadete. */
  imageUrl: string | null;
  profileUrl: string;
}

const getDevelopers = () =>
  customInstance<{ success: boolean; data: Developer[] }>({
    url: "/api/v1/users/developers",
    method: "GET",
  });

const fallbackAvatar = (login: string) =>
  `https://ui-avatars.com/api/?name=${encodeURIComponent(login)}&size=320&background=5b0fe0&color=ffffff&bold=true`;

function DeveloperCard({ developer, index }: { developer: Developer; index: number }) {
  const { t } = useI18n();
  const [firstName, ...rest] = developer.name.split(" ");

  return (
    <article
      className="group relative flex bg-surface border border-lavender/40 shadow-sm clip-42-corner transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_18px_40px_-12px_rgba(91,15,224,0.35)] hover:border-purple/40 animate-fade-in"
      style={{ animationDelay: `${index * 90}ms` }}
    >
      {/* Foto */}
      <div className="relative w-32 shrink-0 self-stretch overflow-hidden bg-purple-deep sm:w-40">
        <img
          src={resolveAvatarUrl(developer.imageUrl) || fallbackAvatar(developer.login)}
          alt={developer.name}
          loading="lazy"
          onError={(e) => {
            e.currentTarget.src = fallbackAvatar(developer.login);
          }}
          className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-purple-deep/80 via-transparent to-transparent" />
        <div className="absolute inset-y-0 right-0 w-1 bg-turquoise" />
        <span className="absolute bottom-2 left-3 font-mono text-[11px] font-black tracking-[0.3em] text-white/90">
          {String(index + 1).padStart(2, "0")}
        </span>
      </div>

      {/* Identificação */}
      <div className="flex min-w-0 flex-1 flex-col gap-3 p-5">
        <div className="min-w-0">
          <p className="text-[10px] font-black tracking-[0.2em] text-gray uppercase">{t("Desenvolvedor")}</p>
          <h2 className="mt-1 font-heading text-lg font-black leading-tight tracking-tight text-ink uppercase sm:text-xl">
            <span className="text-turquoise">_</span>
            {firstName} <span className="text-purple">{rest.join(" ")}</span>
          </h2>
          <span className="mt-2 inline-flex items-center gap-1.5 bg-turquoise px-2 py-1 font-mono text-[11px] font-black tracking-wider text-purple-deep clip-42-corner-sm">
            <Icon name="Terminal" size={12} />
            {developer.login}
          </span>
        </div>

        <a
          href={developer.profileUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-auto flex items-center justify-between gap-2 border border-purple/25 bg-purple/5 px-4 py-2.5 text-xs font-black tracking-wider text-purple uppercase transition-colors clip-42-corner-sm hover:bg-purple hover:text-white focus-visible:outline-2 focus-visible:outline-turquoise"
        >
          <span>{t("Perfil na Intra")}</span>
          <Icon name="ExternalLink" size="sm" className="transition-transform group-hover:translate-x-0.5" />
        </a>
      </div>
    </article>
  );
}

function DeveloperSkeleton() {
  return (
    <div className="flex bg-surface border border-lavender/30 clip-42-corner animate-pulse">
      <div className="h-44 w-32 shrink-0 bg-lavender/25 sm:w-40" />
      <div className="flex-1 space-y-3 p-5">
        <div className="h-2.5 w-20 bg-lavender/30" />
        <div className="h-5 w-40 bg-lavender/30" />
        <div className="h-5 w-24 bg-lavender/25" />
        <div className="h-9 w-full bg-lavender/20" />
      </div>
    </div>
  );
}

export default function DesenvolvedoresPage() {
  const { t } = useI18n();
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["developers"],
    queryFn: getDevelopers,
    staleTime: 60 * 60 * 1000,
  });
  const developers = data?.data ?? [];

  return (
    <div className="animate-fade-in space-y-8 pb-8">
      {/* Cabeçalho */}
      <section className="relative overflow-hidden bg-42-gradient-main px-6 py-8 text-white shadow-lg clip-42-corner-lg sm:px-10 sm:py-10">
        <div className="absolute inset-x-0 top-0 h-1.5 bg-42-stripe" />
        <div
          className="pointer-events-none absolute -right-10 -bottom-16 h-64 w-64 rounded-full opacity-30 blur-3xl"
          style={{ background: "radial-gradient(circle, #14E8C4 0%, transparent 70%)" }}
        />
        {/* Chevrons da 42 em marca d'água */}
        <svg
          viewBox="0 0 400 400"
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-4 hidden h-48 w-48 -translate-y-1/2 opacity-15 sm:block"
        >
          <path d="M40 40 L200 200 L40 360" fill="none" stroke="#14E8C4" strokeWidth="26" />
          <path d="M160 40 L320 200 L160 360" fill="none" stroke="#ffffff" strokeWidth="26" />
        </svg>

        <div className="relative max-w-2xl">
          <span className="inline-flex items-center gap-2 border border-white/15 bg-white/10 px-3 py-1 text-[10px] font-black tracking-[0.2em] text-turquoise uppercase backdrop-blur-sm clip-42-corner-sm">
            <Icon name="CodeXml" size={14} />
            {t("Feito na 42 Luanda")}
          </span>
          <h1 className="mt-4 font-heading text-3xl font-black leading-none tracking-tight uppercase sm:text-4xl">
            <span className="text-turquoise">_</span>
            {t("Quem fez o CheckCadete")}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-white/75 sm:text-base">
            {t(
              "O CheckCadete foi criado por cadetes da 42 Luanda, para cadetes. Conhece a equipa que o pensou, desenhou e programou.",
            )}
          </p>
        </div>
      </section>

      {/* Equipa */}
      {isError ? (
        <div className="flex flex-col items-center gap-4 border border-lavender/40 bg-surface p-10 text-center clip-42-corner">
          <Icon name="AlertCircle" size="xl" className="text-coral" />
          <p className="text-sm text-gray">{t("Não foi possível carregar a equipa.")}</p>
          <button
            type="button"
            onClick={() => refetch()}
            className="bg-purple px-5 py-2.5 text-xs font-black tracking-wider text-white uppercase clip-42-corner-sm hover:bg-purple-dark"
          >
            {t("Tentar novamente")}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {isLoading
            ? Array.from({ length: 4 }).map((_, index) => <DeveloperSkeleton key={index} />)
            : developers.map((developer, index) => (
                <DeveloperCard key={developer.login} developer={developer} index={index} />
              ))}
        </div>
      )}

      <p className="flex items-center justify-center gap-2 text-center text-xs font-bold tracking-wider text-gray uppercase">
        {t("Feito com")}
        <Icon name="Heart" size={14} className="fill-coral text-coral" />
        {t("por cadetes da 42 Luanda")}
      </p>
    </div>
  );
}
