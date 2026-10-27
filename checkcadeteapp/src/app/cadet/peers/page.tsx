"use client";

import React, { useState } from "react";
import { Icon } from "@/components/common/Icon";
import { listStudentsByCourse } from "@/shared/api/generated/utilizadores/utilizadores";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/shared/hooks/useAuth";
import { CadetPeerCard } from "@/components/cadet/CadetPeerCard";
import { CardSkeleton } from "@/components/common/Skeleton";
import { EmptyState } from "@/components/common/EmptyState";
import { useI18n } from "@/shared/i18n/I18nProvider";

export default function CadetPeersPage() {
  const { user } = useAuth();
  const { t } = useI18n();
  const [page, setPage] = useState(1);
  const [searchTerm, setSearchTerm] = useState("");

  const { data: peersData, isLoading, error } = useQuery({
    queryKey: ['peers', user?.cursusId, page],
    queryFn: () => listStudentsByCourse(user!.cursusId!, { status: 'all', perPage: 24, page }),
    enabled: !!user?.cursusId,
  });
  
  const pagination = (peersData as any)?.pagination;

  const students = Array.isArray(peersData) 
    ? peersData 
    : (peersData as any)?.data 
      ? (peersData as any).data 
      : [];

  const filteredStudents = (students || []).filter((student: any) => 
    student.login?.toLowerCase().includes(searchTerm.toLowerCase()) || 
    student.firstName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    student.lastName?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (!user?.cursusId && !isLoading) {
    return (
      <EmptyState 
        icon="Briefcase"
        title={t("Curso Inativo")}
        description={t("Necessita de ter um Curso ativo associado à sua conta para visualizar o diretório de colegas.")}
      />
    );
  }

  if (error || (peersData && !(peersData as any).success)) {
    return (
      <div className="animate-fade-in flex flex-col items-center justify-center p-12 text-center space-y-4">
        <Icon name="AlertCircle" size="xl" className="text-coral" />
        <h2 className="font-heading font-black text-xl text-ink uppercase">{t("Erro ao carregar dados")}</h2>
        <p className="text-sm text-gray">
          {t("Não foi possível carregar o diretório de colegas no momento.")}
        </p>
      </div>
    );
  }

  return (
    <div className="animate-fade-in space-y-8">
      {/* Header com busca unificada */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-lavender/30 pb-4">
        <div>
          <h1 className="font-heading font-black text-2xl text-ink uppercase flex items-center gap-2">
            <span className="text-turquoise">_</span>{t("Colegas de Cursus")}
          </h1>
          <p className="text-xs text-gray mt-1">
            {t("Diretório oficial de cadetes inscritos no teu cursus")}
          </p>
        </div>
        
        <div className="relative w-full sm:w-72">
           <Icon name="Search" size="sm" className="absolute left-3 top-1/2 -translate-y-1/2 text-gray pointer-events-none" />
           <input 
              type="text" 
              placeholder={t("Pesquisar por login ou nome...")} 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-surface border border-lavender/50 rounded-sm text-sm text-ink placeholder-gray/60 focus:outline-none focus:border-turquoise focus:ring-1 focus:ring-turquoise shadow-sm transition-all" 
           />
        </div>
      </div>

      {/* Grid com componente unificado CadetPeerCard */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {isLoading && Array.from({ length: 8 }).map((_, index) => (
          <CardSkeleton key={index} />
        ))}

        {!isLoading && filteredStudents.length === 0 && (
          <EmptyState 
            icon="UserX"
            title={t("Nenhum colega encontrado")}
            description={
              searchTerm
                ? t("Não encontramos nenhum cadete correspondente a \"{term}\".", { term: searchTerm })
                : t("Nenhum cadete registado neste curso.")
            }
          />
        )}

        {!isLoading && filteredStudents.map((student: any) => (
          <CadetPeerCard key={student.id || student.login} student={student} />
        ))}
      </div>

      {/* Paginação Estilizada */}
      {!isLoading && pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-center gap-4 pt-6 pb-8">
          <button 
            disabled={!pagination.hasPreviousPage}
            aria-label={t("Página anterior")}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="w-10 h-10 rounded-sm flex items-center justify-center border border-lavender/40 bg-surface shadow-sm hover:border-turquoise hover:text-purple text-ink disabled:opacity-40 disabled:hover:border-lavender/40 disabled:hover:text-ink transition-all"
          >
            <Icon name="ChevronLeft" size="sm" />
          </button>
          
          <div className="text-xs font-mono font-bold text-gray uppercase tracking-widest px-3 py-2 bg-surface border border-lavender/30 rounded-sm">
            {t("Página")} <span className="text-purple font-black">{pagination.page}</span> {t("de")} {pagination.totalPages}
          </div>

          <button 
            disabled={!pagination.hasNextPage}
            aria-label={t("Página seguinte")}
            onClick={() => setPage((p) => p + 1)}
            className="w-10 h-10 rounded-sm flex items-center justify-center border border-lavender/40 bg-surface shadow-sm hover:border-turquoise hover:text-purple text-ink disabled:opacity-40 disabled:hover:border-lavender/40 disabled:hover:text-ink transition-all"
          >
            <Icon name="ChevronRight" size="sm" />
          </button>
        </div>
      )}
    </div>
  );
}
