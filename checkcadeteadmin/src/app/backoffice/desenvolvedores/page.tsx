"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { resolveAvatarUrl } from "@/components/ui/Avatar";
import { apiClient } from "@/lib/http/client";

interface Developer {
  login: string;
  name: string;
  /** Foto no CDN da Intra; null para quem ainda não entrou na CheckCadete. */
  imageUrl: string | null;
  profileUrl: string;
}

const CUT_CORNER = "polygon(0 0, calc(100% - 18px) 0, 100% 18px, 100% 100%, 0 100%)";
const CUT_CORNER_SM = "polygon(0 0, calc(100% - 8px) 0, 100% 8px, 100% 100%, 0 100%)";

const fallbackAvatar = (login: string) =>
  `https://ui-avatars.com/api/?name=${encodeURIComponent(login)}&size=320&background=1B0B3F&color=14E8C4&bold=true`;

function DeveloperCard({ developer, index }: { developer: Developer; index: number }) {
  const [imageFailed, setImageFailed] = useState(false);
  const photo =
    (!imageFailed && resolveAvatarUrl(developer.imageUrl)) || fallbackAvatar(developer.login);
  const [firstName, ...rest] = developer.name.split(" ");

  return (
    <article
      className="group border-border bg-surface animate-fade-in relative flex border shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-xl"
      style={{ clipPath: CUT_CORNER, animationDelay: `${index * 80}ms` }}
    >
      {/* Barra lateral turquesa, assinatura dos cartões do backoffice */}
      <div className="bg-module-accent w-1.5 shrink-0 transition-all duration-300 group-hover:w-2.5" />

      <div className="flex min-w-0 flex-1 items-center gap-5 p-5">
        {/* Foto com moldura em chevron */}
        <div className="relative shrink-0">
          <div
            className="bg-module-deep h-24 w-24 overflow-hidden sm:h-28 sm:w-28"
            style={{ clipPath: CUT_CORNER }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- foto via proxy autenticado, com fallback */}
            <img
              src={photo}
              alt={developer.name}
              loading="lazy"
              onError={() => setImageFailed(true)}
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
            />
          </div>
          <span
            className="bg-module-deep text-module-deep-accent absolute -bottom-2 -left-2 px-2 py-0.5 font-mono text-[10px] font-black tracking-widest"
            style={{ clipPath: CUT_CORNER_SM }}
          >
            {String(index + 1).padStart(2, "0")}
          </span>
        </div>

        {/* Identificação */}
        <div className="min-w-0 flex-1">
          <p className="text-text-muted text-[10px] font-extrabold tracking-[0.2em] uppercase">
            Desenvolvedor
          </p>
          <h2 className="text-text-primary mt-1 text-lg leading-tight font-black tracking-tight uppercase sm:text-xl">
            <span className="text-brand-on-surface">_</span>
            {firstName}{" "}
            <span className="text-accent dark:text-module-accent">{rest.join(" ")}</span>
          </h2>
          <p className="text-brand-on-surface mt-1 flex items-center gap-1.5 font-mono text-sm font-bold">
            <Icon name="Terminal" size={14} />
            {developer.login}
          </p>

          <a
            href={developer.profileUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="border-border text-text-secondary hover:border-module-accent hover:bg-module-accent hover:text-module-accent-fg focus-visible:outline-module-accent mt-4 inline-flex items-center gap-2 border px-3 py-1.5 text-[11px] font-black tracking-wider uppercase transition-colors focus-visible:outline-2"
            style={{ clipPath: CUT_CORNER_SM }}
          >
            Perfil na Intra
            <Icon name="ExternalLink" size={13} />
          </a>
        </div>
      </div>
    </article>
  );
}

function DeveloperSkeleton() {
  return (
    <div
      className="border-border bg-surface flex animate-pulse items-center gap-5 border p-5"
      style={{ clipPath: CUT_CORNER }}
    >
      <div className="bg-secondary h-24 w-24 shrink-0 sm:h-28 sm:w-28" />
      <div className="flex-1 space-y-3">
        <div className="bg-secondary h-2.5 w-24" />
        <div className="bg-secondary h-5 w-44" />
        <div className="bg-secondary h-3 w-20" />
        <div className="bg-secondary h-7 w-32" />
      </div>
    </div>
  );
}

export default function DesenvolvedoresPage() {
  const [developers, setDevelopers] = useState<Developer[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const res = await apiClient<{ success: boolean; data: Developer[] }>("/users/developers");
      setDevelopers(res.data);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carregamento inicial
    void load();
  }, [load]);

  return (
    <div className="space-y-8">
      {/* Cabeçalho */}
      <div
        className="border-module-deep-border bg-module-deep relative overflow-hidden border p-5 text-white shadow-2xl sm:p-6 md:p-8"
        style={{ clipPath: "polygon(0 0, calc(100% - 24px) 0, 100% 24px, 100% 100%, 0 100%)" }}
      >
        <div className="bg-42-stripe absolute top-0 right-0 left-0 h-1.5" />
        <div className="bg-module-deep-accent absolute top-0 bottom-0 left-0 w-2" />
        <div
          className="pointer-events-none absolute inset-0 opacity-30"
          style={{
            background:
              "radial-gradient(ellipse at 85% 20%, var(--color-module-accent) 0%, transparent 60%), linear-gradient(115deg, transparent 40%, var(--color-module-mid) 40%, var(--color-module-mid) 60%, transparent 60%)",
          }}
        />
        {/* Chevrons da 42 em marca d'água */}
        <svg
          viewBox="0 0 400 400"
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-6 hidden h-40 w-40 -translate-y-1/2 opacity-20 md:block"
        >
          <path d="M40 40 L200 200 L40 360" fill="none" stroke="#14E8C4" strokeWidth="26" />
          <path d="M160 40 L320 200 L160 360" fill="none" stroke="#5B21C4" strokeWidth="26" />
        </svg>

        <div className="relative z-10 max-w-[48rem]">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <Badge variant="brand" icon="CodeXml">
              Equipa CheckCadete
            </Badge>
            <span className="text-module-deep-accent text-xs font-extrabold tracking-widest uppercase">
              42 Luanda Backoffice
            </span>
          </div>
          <h1 className="text-xl font-black tracking-tight text-white uppercase sm:text-2xl">
            <span className="text-module-deep-accent">_</span>DESENVOLVEDORES
          </h1>
          <p className="text-module-deep-fg mt-1 text-xs leading-relaxed sm:mt-2 sm:text-sm">
            O CheckCadete — app dos cadetes, backoffice e API — foi pensado, desenhado e programado
            por cadetes da 42 Luanda. Esta é a equipa por trás de cada scan, refeição e evento.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-white/10 pt-3 text-xs">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-white/90 backdrop-blur-xs">
              <span className="bg-module-deep-accent h-2 w-2 rounded-full" />
              <span className="font-bold">{developers?.length ?? 4}</span> desenvolvedores
            </div>
            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-white/90 backdrop-blur-xs">
              <span className="h-2 w-2 rounded-full bg-violet-400" />
              App · Admin · API
            </div>
          </div>
        </div>
      </div>

      {/* Equipa */}
      {failed ? (
        <div
          className="border-border bg-surface flex flex-col items-center gap-4 border p-10 text-center"
          style={{ clipPath: CUT_CORNER }}
        >
          <Icon name="AlertCircle" size="xl" className="text-error" />
          <p className="text-text-secondary text-sm">Não foi possível carregar a equipa.</p>
          <Button variant="brand" size="sm" iconLeft="RefreshCw" onClick={() => void load()}>
            Tentar novamente
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {developers
            ? developers.map((developer, index) => (
                <DeveloperCard key={developer.login} developer={developer} index={index} />
              ))
            : Array.from({ length: 4 }).map((_, index) => <DeveloperSkeleton key={index} />)}
        </div>
      )}

      <p className="text-text-muted flex items-center justify-center gap-2 text-center text-xs font-bold tracking-wider uppercase">
        Feito com
        <Icon name="Heart" size={14} className="fill-error text-error" />
        por cadetes da 42 Luanda
      </p>
    </div>
  );
}
