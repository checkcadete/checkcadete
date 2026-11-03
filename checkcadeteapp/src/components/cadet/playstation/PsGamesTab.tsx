"use client";

import React, { useState } from "react";
import { Icon } from "@/components/common/Icon";
import type { PsGame } from "@/shared/types/playstation.types";
import { useI18n } from "@/shared/i18n/I18nProvider";

interface PsGamesTabProps {
  games: PsGame[];
  isLoading: boolean;
}

export function PsGamesTab({ games, isLoading }: PsGamesTabProps) {
  const { t } = useI18n();
  const [searchTerm, setSearchTerm] = useState("");

  const filteredGames = games.filter((g) => {
    const term = searchTerm.toLowerCase();
    return (
      g.title.toLowerCase().includes(term) ||
      (g.category && g.category.toLowerCase().includes(term)) ||
      (g.description && g.description.toLowerCase().includes(term))
    );
  });

  return (
    <div className="space-y-6">
      {/* Topo e Pesquisa */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 border-b border-lavender/30 pb-4">
        <div>
          <h3 className="font-heading font-black text-sm text-ink uppercase flex items-center gap-2">
            <span className="text-turquoise">_</span>{t("Catálogo de Jogos Aprovados (Art. 6.º)")}
          </h3>
          <p className="text-xs text-gray mt-0.5">
            {t("Títulos homologados pela direção pedagógica para utilização no campus.")}
          </p>
        </div>

        <div className="relative sm:min-w-[240px]">
          <Icon
            name="Search"
            size="xs"
            className="absolute left-3 top-1/2 -translate-y-1/2 text-gray"
          />
          <input
            type="text"
            placeholder={t("Pesquisar título ou género...")}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 border border-lavender/30 rounded-sm text-xs text-ink bg-surface focus:outline-none focus:border-turquoise placeholder:text-gray/50"
          />
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center items-center h-48 bg-surface border border-lavender/30 rounded-sm">
          <div className="animate-spin text-purple">
            <Icon name="Loader2" size="xl" />
          </div>
        </div>
      ) : filteredGames.length === 0 ? (
        <div className="bg-surface border border-lavender/30 rounded-sm p-8 text-center space-y-2">
          <Icon name="Gamepad" size="xl" className="text-gray mx-auto" />
          <h4 className="font-heading font-black text-ink uppercase text-sm">
            {t("Nenhum Jogo Encontrado")}
          </h4>
          <p className="text-gray text-xs">
            {searchTerm
              ? t("Nenhum jogo corresponde aos critérios de pesquisa.")
              : t("Ainda não existem jogos registados no catálogo.")}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredGames.map((game) => (
            <div
              key={game.id}
              className="bg-surface border border-lavender/30 rounded-sm p-5 shadow-sm space-y-3 relative overflow-hidden group hover:border-purple transition-colors"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="p-2.5 bg-purple/10 text-purple rounded-sm group-hover:bg-purple group-hover:text-white transition-colors">
                  <Icon name="Gamepad2" size="md" />
                </div>

                <div className="flex items-center gap-1.5">
                  {game.maxPlayers && (
                    <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded-sm bg-lavender/20 text-purple-deep">
                      {game.maxPlayers}P
                    </span>
                  )}
                  {game.pegiRating && (
                    <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded-sm bg-coral/20 text-coral">
                      PEGI {game.pegiRating}
                    </span>
                  )}
                </div>
              </div>

              <div>
                <h4 className="font-heading font-black text-sm text-ink uppercase tracking-tight line-clamp-1">
                  {game.title}
                </h4>
                {game.category && (
                  <span className="text-[11px] font-mono text-purple font-semibold uppercase block mt-0.5">
                    {game.category}
                  </span>
                )}
              </div>

              {game.description && (
                <p className="text-xs text-gray leading-relaxed line-clamp-2">
                  {game.description}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
