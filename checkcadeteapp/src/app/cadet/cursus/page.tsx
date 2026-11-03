"use client";

import React from "react";
import { Icon } from "@/components/common/Icon";
import { useAuth } from "@/shared/hooks/useAuth";
import { useQuery } from "@tanstack/react-query";
import { findStudentByLogin } from "@/shared/api/generated/utilizadores/utilizadores";
import { useI18n } from "@/shared/i18n/I18nProvider";

export default function CadetCursusPage() {
  const { user } = useAuth();
  const { t } = useI18n();

  const { data, isLoading, error } = useQuery({
    queryKey: ['student-cursus', user?.cursusId, user?.login],
    queryFn: () => findStudentByLogin(user!.cursusId!, { login: user!.login }),
    enabled: !!user?.cursusId && !!user?.login,
  });

  if (!user) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin text-purple">
          <Icon name="Loader2" size="xl" />
        </div>
      </div>
    );
  }

  if (!user.cursusId) {
    return (
      <div className="animate-fade-in flex flex-col items-center justify-center h-64 text-center space-y-4">
        <Icon name="SearchX" size="xl" className="text-gray" />
        <h2 className="font-heading font-black text-xl text-ink uppercase">{t("Nenhum Cursus Encontrado")}</h2>
        <p className="text-sm text-gray">{t("Não estás matriculado em nenhum Cursus no momento.")}</p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin text-purple">
          <Icon name="Loader2" size="xl" />
        </div>
      </div>
    );
  }

  if (error || !(data as any)?.success) {
    return (
      <div className="animate-fade-in flex flex-col items-center justify-center h-64 text-center space-y-4">
        <Icon name="AlertCircle" size="xl" className="text-coral" />
        <h2 className="font-heading font-black text-xl text-ink uppercase">{t("Erro ao carregar dados")}</h2>
        <p className="text-sm text-gray">{t("Não foi possível carregar as informações do teu Cursus.")}</p>
      </div>
    );
  }

  const studentInfo = (data as any)?.data;

  return (
    <div className="animate-fade-in space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-lavender/30 pb-4">
        <h1 className="font-heading font-black text-2xl text-ink uppercase flex items-center gap-2">
          <span className="text-turquoise">_</span>{t("Meu Perfil Académico")}
        </h1>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Level card */}
        <div className="bg-purple text-white p-6 shadow-xl rounded-sm clip-42-corner-lg lg:clip-none relative overflow-hidden">
          <div className="chevron-track" aria-hidden="true" style={{ opacity: 0.3, fontSize: '3rem', top: '25%' }}>
            <span>›</span><span>›</span><span>›</span><span>›</span><span>›</span>
          </div>
          <div className="bg-42-stripe absolute top-0 right-0 left-0 h-1.5" />
          <div className="absolute top-0 bottom-0 left-0 w-1.5 bg-turquoise" />
          <div className="pointer-events-none absolute inset-0 opacity-50" style={{ background: "linear-gradient(115deg, transparent 40%, var(--color-purple-dark) 40%, var(--color-purple-dark) 60%, transparent 60%)" }} />

          <div className="relative z-10 space-y-3">
            <span className="text-xs font-extrabold tracking-[0.2em] text-turquoise uppercase">
              {String(studentInfo.cursusName || `Cursus #${user.cursusId}`)}
            </span>
            <h2 className="font-heading font-black text-3xl sm:text-4xl text-white uppercase">
              {t("Nível {level}", { level: studentInfo.level?.toFixed(2) || "0.00" })}
            </h2>
            <p className="text-xs text-lavender">{t("Nível actual no percurso na 42 Luanda.")}</p>
          </div>
          
          <div className="relative z-10 mt-6 pt-4 border-t border-white/20 flex justify-between items-center font-mono text-xs text-lavender">
            <div className="flex flex-col gap-1">
              <span className="uppercase font-bold text-[9px] tracking-widest text-[#14e8c4]">{t("Status Intra")}</span>
              <span className="text-white bg-[#5b21c4] px-2 py-0.5 rounded-sm font-bold uppercase w-fit">
                {studentInfo.active ? t("Activo") : t("Inactivo")}
              </span>
            </div>
            
             <div className="flex flex-col gap-1 items-end">
              <span className="uppercase font-bold text-[9px] tracking-widest text-[#14e8c4]">Grade</span>
              <span className="text-white font-bold uppercase">
                {String(studentInfo.grade || "Member")}
              </span>
            </div>
          </div>
        </div>
        
        {/* Info Card */}
        <div className="bg-surface border-l-4 border-l-turquoise rounded-sm p-6 shadow-sm flex flex-col justify-center space-y-4">
           <h2 className="font-heading font-black text-lg text-ink uppercase flex items-center gap-2">
             <Icon name="Info" size="sm" className="text-purple" /> {t("Informações")}
           </h2>
           <p className="text-sm text-gray">
             {t("O nível e o estado apresentados são sincronizados com a Intra da 42. Em breve vais poder acompanhar aqui mais detalhes do teu percurso.")}
           </p>
        </div>
      </div>
    </div>
  );
}
