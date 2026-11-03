"use client";

import React from "react";
import type { WsWorkstation } from "@/lib/workstations/types";

/*
 * Estados de um posto: nome, cor e marcador.
 * A grelha, a planta e os filtros usam estas definições, para mostrarem sempre o mesmo.
 */

type Health = "OK" | "DEGRADED" | "DOWN" | "MAINTENANCE";

export const HEALTH_STYLE: Record<
  Health,
  { label: string; plural: string; shape: string; card: string; swatch: string; dot: string }
> = {
  OK: {
    label: "Operacional",
    plural: "Operacionais",
    shape: "fill-emerald-500/15 stroke-emerald-500",
    card: "border-emerald-500/40 bg-emerald-500/5 hover:border-emerald-500",
    swatch: "border-emerald-500 bg-emerald-500/15",
    dot: "bg-emerald-500",
  },
  DEGRADED: {
    label: "Degradado",
    plural: "Degradados",
    shape: "fill-amber-400/25 stroke-amber-400",
    card: "border-amber-400/60 bg-amber-400/10 hover:border-amber-400",
    swatch: "border-amber-400 bg-amber-400/25",
    dot: "bg-amber-400",
  },
  DOWN: {
    label: "Em Baixo",
    plural: "Em Baixo",
    shape: "fill-red-500/30 stroke-red-500",
    card: "border-red-500/60 bg-red-500/10 hover:border-red-500",
    swatch: "border-red-500 bg-red-500/30",
    dot: "bg-red-500",
  },
  MAINTENANCE: {
    label: "Manutenção",
    plural: "Manutenção",
    shape: "fill-violet-500/25 stroke-violet-500",
    card: "border-violet-500/60 bg-violet-500/10 hover:border-violet-500",
    swatch: "border-violet-500 bg-violet-500/25",
    dot: "bg-violet-500",
  },
};

export function healthStyle(health: string) {
  return HEALTH_STYLE[health as Health] ?? HEALTH_STYLE.OK;
}

// Marcadores por cima do posto
export const OCCUPIED_FILL = "fill-module-accent";
export const TICKET_FILL = "fill-red-500";
export const SUSPECT_FILL = "fill-orange-500";

export type StationFilterId =
  | "ALL"
  | Health
  | "OCCUPIED"
  | "TICKET"
  | "SUSPECT";

type Marker = { kind: "none" } | { kind: "health"; health: Health } | { kind: "occupied" | "ticket" | "suspect" };

// A lista do admin traz o número de tickets activos; o mapa público traz a lista
export const activeTicketCount = (ws: WsWorkstation) => ws.activeTickets ?? ws.issues?.length ?? 0;

// No mapa só entram os postos em uso (como nas contagens da API)
export const isOnMap = (ws: WsWorkstation) => ws.active !== false && ws.health !== "RETIRED";

const hasTicket = (ws: WsWorkstation) => activeTicketCount(ws) > 0;

export const STATION_FILTERS: {
  id: StationFilterId;
  label: string;
  marker: Marker;
  matches: (ws: WsWorkstation) => boolean;
}[] = [
  { id: "ALL", label: "Todos", marker: { kind: "none" }, matches: () => true },
  ...(["OK", "DEGRADED", "DOWN", "MAINTENANCE"] as Health[]).map((health) => ({
    id: health,
    label: HEALTH_STYLE[health].plural,
    marker: { kind: "health" as const, health },
    matches: (ws: WsWorkstation) => ws.health === health,
  })),
  {
    id: "OCCUPIED",
    label: "Ocupados",
    marker: { kind: "occupied" },
    matches: (ws) => !!ws.occupancy?.occupied,
  },
  { id: "TICKET", label: "Com Ticket", marker: { kind: "ticket" }, matches: hasTicket },
  { id: "SUSPECT", label: "Suspeitos", marker: { kind: "suspect" }, matches: (ws) => !!ws.suspect },
];

export function matchesStationFilter(ws: WsWorkstation, filter: StationFilterId) {
  return (STATION_FILTERS.find((f) => f.id === filter) ?? STATION_FILTERS[0]).matches(ws);
}

export function StatusMarker({ marker }: { marker: Marker }) {
  switch (marker.kind) {
    case "health":
      return <span className={`h-2.5 w-3.5 shrink-0 rounded-xs border ${HEALTH_STYLE[marker.health].swatch}`} />;
    case "occupied":
      return <span className="bg-module-accent h-2 w-2 shrink-0 rounded-full" />;
    case "ticket":
      return <span className="h-2 w-2 shrink-0 rounded-full bg-red-500" />;
    case "suspect":
      return (
        <svg viewBox="0 0 10 9" className="h-2.5 w-2.5 shrink-0 fill-orange-500" aria-hidden>
          <path d="M5 0 10 9H0z" />
        </svg>
      );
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
  workstations: WsWorkstation[];
  value: StationFilterId;
  onChange: (filter: StationFilterId) => void;
  scope: string;
}) {
  return (
    <div className="bg-surface border-border flex flex-wrap items-center gap-x-3 gap-y-2 rounded-sm border px-4 py-2.5 text-xs">
      <span className="text-text-secondary font-mono text-[10px] font-black tracking-widest uppercase">
        {scope}
      </span>
      <div className="flex flex-wrap items-center gap-1.5">
        {STATION_FILTERS.map((f) => {
          const count = workstations.filter(f.matches).length;
          const active = value === f.id;
          return (
            <button
              key={f.id}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(f.id)}
              className={`flex items-center gap-1.5 rounded-sm border px-2.5 py-1 text-xs font-bold uppercase transition-all ${
                active
                  ? "bg-module-accent/15 border-module-accent text-text-primary"
                  : "text-text-secondary hover:text-text-primary hover:border-border border-transparent"
              }`}
            >
              <StatusMarker marker={f.marker} />
              {f.label}
              <span className="text-text-muted font-mono text-[10px]">{count}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
