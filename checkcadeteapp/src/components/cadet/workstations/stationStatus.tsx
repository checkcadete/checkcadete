"use client";

import React from "react";
import { useI18n } from "@/shared/i18n/I18nProvider";

/*
 * Estados de um posto: nome, cor e marcador.
 * A grelha, a planta e os filtros usam estas definições, para mostrarem sempre o mesmo.
 */

type Health = "OK" | "DEGRADED" | "DOWN" | "MAINTENANCE";

export interface StatusStation {
  health: string;
  occupancy?: { occupied: boolean } | null;
  issues?: unknown[] | null;
}

export const HEALTH_STYLE: Record<
  Health,
  { label: string; plural: string; shape: string; card: string; swatch: string }
> = {
  OK: {
    label: "Operacional",
    plural: "Operacionais",
    shape: "fill-emerald-500/15 stroke-emerald-500",
    card: "bg-surface border-emerald-500/40 hover:border-emerald-500 hover:shadow-xs",
    swatch: "border-emerald-500 bg-emerald-500/15",
  },
  DEGRADED: {
    label: "Degradado",
    plural: "Degradados",
    shape: "fill-amber-400/25 stroke-amber-500",
    card: "bg-amber-400/10 border-amber-500/50 hover:border-amber-500",
    swatch: "border-amber-500 bg-amber-400/25",
  },
  DOWN: {
    label: "Em Baixo",
    plural: "Em Baixo",
    shape: "fill-red-500/30 stroke-red-500",
    card: "bg-red-500/10 border-red-500/50 hover:border-red-500",
    swatch: "border-red-500 bg-red-500/30",
  },
  MAINTENANCE: {
    label: "Manutenção",
    plural: "Manutenção",
    shape: "fill-violet-500/25 stroke-violet-500",
    card: "bg-violet-500/10 border-violet-500/50 hover:border-violet-500",
    swatch: "border-violet-500 bg-violet-500/25",
  },
};

export function healthStyle(health: string) {
  return HEALTH_STYLE[health as Health] ?? HEALTH_STYLE.OK;
}

// Marcadores por cima do posto
export const OCCUPIED_FILL = "fill-purple";
export const MY_SEAT_FILL = "fill-turquoise";
export const TICKET_FILL = "fill-red-500";

const isOccupied = (ws: StatusStation) => !!ws.occupancy?.occupied;
const hasTicket = (ws: StatusStation) => (ws.issues?.length ?? 0) > 0;
// Livre = ninguém sentado e a funcionar (mesmo com limitações), como o "disponível" da API
const isFree = (ws: StatusStation) => !isOccupied(ws) && (ws.health === "OK" || ws.health === "DEGRADED");

export type StationFilterId = "ALL" | "FREE" | "OCCUPIED" | "DEGRADED" | "DOWN" | "MAINTENANCE" | "TICKET";

type Marker = { kind: "none" } | { kind: "health"; health: Health } | { kind: "occupied" | "ticket" };

export const STATION_FILTERS: {
  id: StationFilterId;
  label: string;
  marker: Marker;
  matches: (ws: StatusStation) => boolean;
}[] = [
  { id: "ALL", label: "Todos", marker: { kind: "none" }, matches: () => true },
  { id: "FREE", label: "Livres", marker: { kind: "health", health: "OK" }, matches: isFree },
  { id: "OCCUPIED", label: "Ocupados", marker: { kind: "occupied" }, matches: isOccupied },
  ...(["DEGRADED", "DOWN", "MAINTENANCE"] as const).map((health) => ({
    id: health,
    label: HEALTH_STYLE[health].plural,
    marker: { kind: "health" as const, health },
    matches: (ws: StatusStation) => ws.health === health,
  })),
  { id: "TICKET", label: "Problema Reportado", marker: { kind: "ticket" }, matches: hasTicket },
];

export function matchesStationFilter(ws: StatusStation, filter: StationFilterId) {
  return (STATION_FILTERS.find((f) => f.id === filter) ?? STATION_FILTERS[0]).matches(ws);
}

function StatusMarker({ marker }: { marker: Marker }) {
  switch (marker.kind) {
    case "health":
      return <span className={`h-2.5 w-3.5 shrink-0 rounded-xs border ${HEALTH_STYLE[marker.health].swatch}`} />;
    case "occupied":
      return <span className="h-2 w-2 shrink-0 rounded-full bg-purple" />;
    case "ticket":
      return <span className="h-2 w-2 shrink-0 rounded-full bg-red-500" />;
    default:
      return null;
  }
}

// Filtros com o marcador e a contagem de cada estado: servem também de legenda do mapa
export function StationFilterBar({
  workstations,
  value,
  onChange,
  scope,
}: {
  workstations: StatusStation[];
  value: StationFilterId;
  onChange: (filter: StationFilterId) => void;
  scope: string;
}) {
  const { t } = useI18n();

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 bg-surface p-4 rounded-sm border border-lavender/30 text-xs">
      <div className="flex items-center gap-1.5 font-mono">
        <span className="text-gray uppercase text-[10px] font-black">{scope} ·</span>
        <span className="text-gray uppercase text-[10px] font-black">{t("Total:")}</span>
        <span className="font-black text-purple-deep">{workstations.length}</span>
      </div>

      <div className="flex flex-wrap items-center gap-1 text-[11px] font-black uppercase">
        {STATION_FILTERS.map((f) => {
          const active = value === f.id;
          return (
            <button
              key={f.id}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(f.id)}
              className={`px-2.5 py-1 rounded-sm transition-all flex items-center gap-1.5 cursor-pointer ${
                active
                  ? "bg-purple text-white shadow-xs"
                  : "bg-lavender/20 text-gray hover:bg-lavender/50 hover:text-purple"
              }`}
            >
              <StatusMarker marker={f.marker} />
              {t(f.label)}
              {f.id !== "ALL" && (
                <span className={`font-mono text-[10px] ${active ? "text-white/80" : "text-purple-deep"}`}>
                  {workstations.filter(f.matches).length}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
