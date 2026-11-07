"use client";

import React from "react";
import { useI18n } from "@/shared/i18n/I18nProvider";
import { resolveAvatarUrl } from "@/shared/utils/avatar.utils";

interface CadetPeerCardProps {
  student: any;
}

export function CadetPeerCard({ student }: CadetPeerCardProps) {
  const { t } = useI18n();
  const handleImageError = (e: React.SyntheticEvent<HTMLImageElement, Event>) => {
    e.currentTarget.src = `https://ui-avatars.com/api/?name=${e.currentTarget.alt}&background=5b0fe0&color=ffffff&bold=true`;
  };

  const formattedLevel = typeof student.level === "number" ? student.level.toFixed(2) : (student.level ?? "0.00");

  return (
    <div className="bg-surface border border-lavender/30 shadow-sm hover:shadow-xl hover:border-purple/40 transition-all duration-300 flex flex-col rounded-sm overflow-hidden group hover:-translate-y-1 relative">
      {/* Top Banner com a cor principal (Purple) e padrão stripe 42 */}
      <div className="h-20 bg-gradient-to-r from-purple-dark via-purple to-purple-mid relative overflow-hidden flex-shrink-0">
        <div className="absolute inset-0 bg-42-stripe opacity-15"></div>
        <div className="absolute bottom-0 left-0 right-0 h-1 bg-turquoise/80" />
      </div>

      {/* Conteúdo do Perfil */}
      <div className="px-5 pb-5 -mt-10 flex flex-col relative z-10 flex-1">
        <div className="flex justify-between items-end mb-3">
          {/* Avatar do Cadete */}
          <div className="w-18 h-18 bg-surface p-1 shadow-md rounded-sm border border-lavender/30 overflow-hidden group-hover:border-purple transition-colors">
            <div className="w-full h-full relative bg-purple/10 rounded-xs overflow-hidden">
              <img
                src={resolveAvatarUrl(student.imageUrl) || `https://ui-avatars.com/api/?name=${student.login}&background=5b0fe0&color=ffffff&bold=true`}
                alt={student.login}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                onError={handleImageError}
              />
            </div>
          </div>

          {/* Badge de Status (Ativo / Inativo) */}
          <div className="flex items-center gap-1.5 mb-1 px-2.5 py-1 bg-lavender/15 rounded-sm border border-lavender/30">
            <span className="relative flex h-2 w-2">
              {student.active && (
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-teal opacity-75"></span>
              )}
              <span
                className={`relative inline-flex rounded-full h-2 w-2 ${
                  student.active ? "bg-teal" : "bg-gray/50"
                }`}
              ></span>
            </span>
            <span className={`text-[10px] font-mono font-black uppercase tracking-wider ${student.active ? "text-purple" : "text-gray"}`}>
              {student.active ? t("Activo") : t("Inactivo")}
            </span>
          </div>
        </div>

        {/* Informações Principais do Cadete */}
        <div className="mb-4">
          <h3 className="font-heading font-black text-xl text-ink uppercase tracking-tight group-hover:text-purple transition-colors flex items-center gap-1.5 min-w-0 break-all">
            <span className="text-turquoise font-mono text-base shrink-0">_</span>
            {student.login}
          </h3>
          <p className="text-xs text-gray font-medium truncate w-full mt-0.5">
            {student.firstName || student.lastName ? `${student.firstName || ''} ${student.lastName || ''}`.trim() : student.displayName || 'Cadete 42'}
          </p>
        </div>

        {/* Métricas do Cadete (Nível & Grade) no rodapé */}
        <div className="w-full grid grid-cols-2 gap-2 mt-auto pt-2 border-t border-lavender/20">
          <div className="flex flex-col p-2.5 bg-lavender/10 border border-lavender/20 rounded-sm text-center">
            <span className="text-[9px] font-mono uppercase tracking-widest text-gray font-bold block mb-0.5">
              {t("Nível")}
            </span>
            <span className="font-black text-purple text-base tracking-tight font-mono">
              {formattedLevel}
            </span>
          </div>
          
          <div className="flex flex-col p-2.5 bg-purple/5 border border-purple/15 rounded-sm text-center">
            <span className="text-[9px] font-mono uppercase tracking-widest text-purple/80 font-bold block mb-0.5">
              Grade
            </span>
            <span className="font-black text-purple text-base tracking-tight truncate">
              {student.grade || "Novice"}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
