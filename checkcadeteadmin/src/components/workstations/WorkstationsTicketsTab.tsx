"use client";

import React, { useEffect, useState } from "react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Badge } from "@/components/ui/Badge";
import { fetchStaffTickets } from "@/lib/workstations/client";
import type {
  PaginatedResult,
  WsCluster,
  WsTicket,
  WsTicketCategory,
  WsTicketStatus,
} from "@/lib/workstations/types";
import {
  CATEGORY_LABEL,
  errorMessage,
  TicketCategoryBadge,
  TicketImpactBadge,
  TicketStatusBadge,
  formatDateTime,
} from "./WorkstationsShared";

interface WorkstationsTicketsTabProps {
  clusters: WsCluster[];
  onSelectTicket: (ticketId: string) => void;
  onSelectWorkstation: (workstationId: string) => void;
  refreshKey?: number;
}

export function WorkstationsTicketsTab({
  clusters,
  onSelectTicket,
  onSelectWorkstation,
  refreshKey,
}: WorkstationsTicketsTabProps) {
  const [ticketsResult, setTicketsResult] = useState<PaginatedResult<WsTicket> | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Filters
  const [statusFilter, setStatusFilter] = useState<string>("ACTIVE");
  const [impactFilter, setImpactFilter] = useState<string>("ALL");
  const [categoryFilter, setCategoryFilter] = useState<WsTicketCategory | "ALL">("ALL");
  const [clusterFilter, setClusterFilter] = useState<string>("ALL");
  const [assignedFilter, setAssignedFilter] = useState<"ALL" | "me" | "none">("ALL");
  const [sortOption, setSortOption] = useState<"priority" | "oldest" | "newest">("priority");
  const [page, setPage] = useState(1);

  const loadTickets = () => {
    setIsLoading(true);
    fetchStaffTickets({
      status:
        statusFilter !== "ACTIVE" && statusFilter !== "ALL"
          ? (statusFilter as WsTicketStatus)
          : undefined,
      active: statusFilter === "ACTIVE" ? "true" : undefined,
      impact: impactFilter !== "ALL" ? impactFilter : undefined,
      category: categoryFilter !== "ALL" ? categoryFilter : undefined,
      clusterId: clusterFilter !== "ALL" ? clusterFilter : undefined,
      assigned: assignedFilter !== "ALL" ? assignedFilter : undefined,
      sort: sortOption,
      page,
      perPage: 20,
    })
      .then((res) => {
        setTicketsResult(res);
        setLoadError(null);
      })
      .catch((err) => setLoadError(errorMessage(err, "Erro ao carregar os tickets.")))
      .finally(() => setIsLoading(false));
  };

  useEffect(() => {
    loadTickets();
  }, [
    statusFilter,
    impactFilter,
    categoryFilter,
    clusterFilter,
    assignedFilter,
    sortOption,
    page,
    refreshKey,
  ]);

  const tickets = ticketsResult?.data || [];
  const pagination = ticketsResult?.pagination;

  return (
    <div className="space-y-6">
      {/* Filter Toolbar */}
      <Card className="bg-module-card border-border space-y-4 p-4">
        {/* Status Pills */}
        <div className="border-border/40 flex flex-wrap items-center gap-1.5 border-b pb-3">
          {[
            { id: "ACTIVE", label: "Activos (Fila)" },
            { id: "OPEN", label: "Abertos" },
            { id: "ACKNOWLEDGED", label: "Reconhecidos" },
            { id: "IN_PROGRESS", label: "Em Reparação" },
            { id: "WAITING_PARTS", label: "Aguarda Peças" },
            { id: "RESOLVED", label: "Resolvidos" },
            { id: "CLOSED", label: "Fechados" },
            { id: "REJECTED", label: "Rejeitados" },
            { id: "ALL", label: "Todos" },
          ].map((s) => (
            <button
              key={s.id}
              onClick={() => {
                setStatusFilter(s.id);
                setPage(1);
              }}
              className={`rounded-sm px-3 py-1.5 text-xs font-black uppercase transition-all ${
                statusFilter === s.id
                  ? "bg-module-accent text-module-accent-fg shadow-sm"
                  : "bg-background border-border text-text-secondary hover:text-text-primary border"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        {/* Dropdowns Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            {/* Cluster */}
            <div className="flex min-w-0 items-center gap-1.5">
              <span className="text-text-secondary text-[10px] font-bold uppercase">Cluster:</span>
              <select
                value={clusterFilter}
                onChange={(e) => {
                  setClusterFilter(e.target.value);
                  setPage(1);
                }}
                className="bg-background border-border text-text-primary rounded-sm border px-2.5 py-1 text-xs"
              >
                <option value="ALL">Todos os Clusters</option>
                {clusters.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Impact */}
            <div className="flex min-w-0 items-center gap-1.5">
              <span className="text-text-secondary text-[10px] font-bold uppercase">Impacto:</span>
              <select
                value={impactFilter}
                onChange={(e) => {
                  setImpactFilter(e.target.value);
                  setPage(1);
                }}
                className="bg-background border-border text-text-primary rounded-sm border px-2.5 py-1 text-xs"
              >
                <option value="ALL">Todos</option>
                <option value="BLOCKING">Bloqueante (Down)</option>
                <option value="PARTIAL">Parcial (Degradado)</option>
              </select>
            </div>

            {/* Category */}
            <div className="flex min-w-0 items-center gap-1.5">
              <span className="text-text-secondary text-[10px] font-bold uppercase">Categoria:</span>
              <select
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value as WsTicketCategory | "ALL");
                  setPage(1);
                }}
                className="bg-background border-border text-text-primary rounded-sm border px-2.5 py-1 text-xs"
              >
                <option value="ALL">Todas</option>
                {(Object.keys(CATEGORY_LABEL) as WsTicketCategory[]).map((c) => (
                  <option key={c} value={c}>
                    {CATEGORY_LABEL[c]}
                  </option>
                ))}
              </select>
            </div>

            {/* Assigned */}
            <div className="flex min-w-0 items-center gap-1.5">
              <span className="text-text-secondary text-[10px] font-bold uppercase">
                Atribuição:
              </span>
              <select
                value={assignedFilter}
                onChange={(e) => {
                  setAssignedFilter(e.target.value as any);
                  setPage(1);
                }}
                className="bg-background border-border text-text-primary rounded-sm border px-2.5 py-1 text-xs"
              >
                <option value="ALL">Todos os Tickets</option>
                <option value="me">Atribuídos a Mim</option>
                <option value="none">Sem Responsável</option>
              </select>
            </div>
          </div>

          {/* Sort Order */}
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <span className="text-text-secondary text-[10px] font-bold uppercase">
              Ordenar por:
            </span>
            <select
              value={sortOption}
              onChange={(e) => {
                setSortOption(e.target.value as any);
                setPage(1);
              }}
              className="bg-background border-border text-text-primary max-w-full rounded-sm border px-2.5 py-1 text-xs"
            >
              <option value="priority">Prioridade (Bloqueantes Primeiro)</option>
              <option value="oldest">Mais Antigos</option>
              <option value="newest">Mais Recentes</option>
            </select>
          </div>
        </div>
      </Card>

      {/* Tickets List */}
      {/* Sem spinner nas actualizações em tempo real: só enquanto ainda não há dados */}
      {isLoading && tickets.length === 0 ? (
        <div className="flex justify-center p-16">
          <Icon name="Loader2" size="xl" className="text-module-accent animate-spin" />
        </div>
      ) : loadError ? (
        <Card className="bg-module-card border-border p-16 text-center text-xs font-bold text-red-400">
          {loadError}
        </Card>
      ) : tickets.length === 0 ? (
        <Card className="text-text-secondary bg-module-card border-border p-16 text-center text-xs">
          Nenhum ticket encontrado com os filtros actuais.
        </Card>
      ) : (
        <div className="space-y-2">
          {tickets.map((t) => (
            <div
              key={t.id}
              onClick={() => onSelectTicket(t.id)}
              className="bg-module-card border-border hover:border-module-accent/60 group flex cursor-pointer flex-col justify-between gap-4 rounded-sm border p-4 transition-all md:flex-row md:items-center"
            >
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-module-accent font-mono text-sm font-black">
                    #{t.number}
                  </span>
                  <TicketStatusBadge status={t.status} />
                  <TicketImpactBadge impact={t.impact} />
                  <TicketCategoryBadge category={t.category} />
                  {t.recurrent && (
                    <Badge variant="warning" size="sm">
                      REINCIDENTE
                    </Badge>
                  )}
                  {t.confirmationsCount > 0 && (
                    <span className="py-0.2 bg-module-accent/20 text-module-accent rounded-xs px-1.5 font-mono text-[10px] font-bold">
                      +{t.confirmationsCount} cadetes
                    </span>
                  )}
                </div>

                <p className="text-text-primary max-w-[42rem] truncate text-xs font-medium">
                  {t.description || "Sem descrição"}
                </p>

                <div className="text-text-secondary flex flex-wrap items-center gap-3 font-mono text-[11px]">
                  <span>Criado por @{t.reporter?.login || "desconhecido"}</span>
                  <span>•</span>
                  <span>{formatDateTime(t.createdAt)}</span>
                  {t.assignee && (
                    <>
                      <span>•</span>
                      <span className="text-turquoise font-bold">Resp: @{t.assignee.login}</span>
                    </>
                  )}
                </div>
              </div>

              {/* Workstation Badge & Open button */}
              <div className="flex shrink-0 items-center gap-3 self-start md:self-center">
                {t.workstation && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectWorkstation(t.workstationId);
                    }}
                    className="bg-background border-border hover:border-module-accent text-text-primary flex items-center gap-1.5 rounded-sm border px-3 py-1 font-mono text-xs font-bold"
                  >
                    <Icon name="Monitor" size="xs" className="text-module-accent" />
                    <span>{t.workstation.host}</span>
                    {t.workstation.cluster && (
                      <span className="text-text-secondary font-sans font-normal">
                        · {t.workstation.cluster.name}
                      </span>
                    )}
                  </button>
                )}

                <Button size="sm" variant="outline">
                  Abrir Ficha
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pagination Bar */}
      {pagination && pagination.totalPages > 1 && (
        <div className="text-text-secondary flex flex-wrap items-center justify-between gap-2 pt-2 text-xs">
          <span>
            A mostrar página {pagination.page} de {pagination.totalPages} ({pagination.total}{" "}
            tickets)
          </span>
          <div className="flex gap-1.5">
            <Button
              size="sm"
              variant="outline"
              disabled={!pagination.hasPreviousPage}
              onClick={() => setPage(page - 1)}
            >
              Anterior
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={!pagination.hasNextPage}
              onClick={() => setPage(page + 1)}
            >
              Seguinte
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
