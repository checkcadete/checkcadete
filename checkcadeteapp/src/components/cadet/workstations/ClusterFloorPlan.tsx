"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/common/Icon";
import { useI18n } from "@/shared/i18n/I18nProvider";
import {
  PLAN_ANNEX,
  PLAN_CORRIDORS,
  PLAN_DOORS,
  PLAN_OUTLINE,
  PLAN_ROOMS,
  PLAN_VIEWBOX,
  PLAN_WALLS,
  type PlacedStation,
  type PlanClusterZone,
  type PlanRect,
  type PlanRoom,
  findClusterZone,
  layoutStations,
  roomLabelLayout,
} from "./floorPlan";
import { MY_SEAT_FILL, OCCUPIED_FILL, TICKET_FILL, healthStyle } from "./stationStatus";

export interface FloorPlanCluster {
  id: string;
  name: string;
  slug?: string | null;
  hostPrefix?: string | null;
  totalWorkstations?: number;
  available?: number;
}

export interface FloorPlanStation {
  id: string;
  clusterId: string;
  host: string;
  row?: number | null;
  seat?: number | null;
  posX?: number | null;
  posY?: number | null;
  health: string;
  occupancy?: { occupied: boolean; login?: string };
  issues?: unknown[];
}

interface ClusterFloorPlanProps {
  clusters: FloorPlanCluster[];
  workstations: FloorPlanStation[];
  selectedClusterId?: string;
  /** O posto onde o cadete tem sessão fica destacado */
  currentUserLogin?: string;
  onSelectCluster: (clusterId: string) => void;
  onSelectWorkstation: (workstationId: string) => void;
  /** Postos que não passam no filtro: ficam esbatidos, para não perder a noção do espaço */
  isDimmed?: (workstation: FloorPlanStation) => boolean;
  /** Resultado da pesquisa: posto em destaque */
  isHighlighted?: (workstation: FloorPlanStation) => boolean;
}

// Etiquetas só a partir de certo zoom, para a planta não ficar ilegível de longe
const ZOOM_SHOW_HOST = 2.4;
const ZOOM_SHOW_LOGIN = 3.6;
const MIN_WIDTH = PLAN_VIEWBOX.width / 10;
const MAX_WIDTH = PLAN_VIEWBOX.width * 1.3;
const DRAG_THRESHOLD = 5;

export function ClusterFloorPlan({
  clusters,
  workstations,
  selectedClusterId,
  currentUserLogin,
  onSelectCluster,
  onSelectWorkstation,
  isDimmed,
  isHighlighted,
}: ClusterFloorPlanProps) {
  const { t } = useI18n();
  const { svgRef, view, zoom, zoomBy, fitTo, wasDragged, handlers } = usePlanViewport();
  const containerRef = useRef<HTMLDivElement>(null);
  const [hovered, setHovered] = useState<{ ws: FloorPlanStation; x: number; y: number } | null>(
    null,
  );

  const zones = useMemo(
    () =>
      clusters
        .map((cluster) => ({ cluster, zone: findClusterZone(cluster) }))
        .filter((z): z is { cluster: FloorPlanCluster; zone: PlanClusterZone } => !!z.zone),
    [clusters],
  );
  const unplacedClusters = clusters.filter((c) => !findClusterZone(c));

  const placedByCluster = useMemo(() => {
    const result = new Map<
      string,
      { placed: PlacedStation[]; byId: Map<string, FloorPlanStation> }
    >();
    for (const { cluster, zone } of zones) {
      const stations = workstations.filter((ws) => ws.clusterId === cluster.id);
      result.set(cluster.id, {
        placed: layoutStations(zone, stations),
        byId: new Map(stations.map((ws) => [ws.id, ws])),
      });
    }
    return result;
  }, [zones, workstations]);

  const isMe = (ws: FloorPlanStation) =>
    !!currentUserLogin && !!ws.occupancy?.occupied && ws.occupancy.login === currentUserLogin;

  // Ao escolher outro cluster (separadores ou toque na planta), aproxima-o
  const lastFocused = useRef<string | undefined>(selectedClusterId);
  useEffect(() => {
    if (!selectedClusterId || selectedClusterId === lastFocused.current) return;
    lastFocused.current = selectedClusterId;
    const target = zones.find((z) => z.cluster.id === selectedClusterId);
    if (target) fitTo(target.zone.room, 40);
  }, [selectedClusterId, zones, fitTo]);

  // Em ecrãs pequenos a escola inteira fica pequena demais: começa no cluster seleccionado
  const initialFocusDone = useRef(false);
  useEffect(() => {
    if (initialFocusDone.current || zones.length === 0) return;
    initialFocusDone.current = true;
    if ((svgRef.current?.clientWidth ?? 0) >= 640) return;
    const target = zones.find((z) => z.cluster.id === selectedClusterId);
    if (target) fitTo(target.zone.room, 20);
  }, [zones, selectedClusterId, fitTo, svgRef]);

  const focusSelected = () => {
    const target = zones.find((z) => z.cluster.id === selectedClusterId);
    if (target) fitTo(target.zone.room, 40);
  };

  const showTooltip = (ws: FloorPlanStation, event: React.PointerEvent) => {
    const box = containerRef.current?.getBoundingClientRect();
    if (!box || event.pointerType !== "mouse") return;
    setHovered({ ws, x: event.clientX - box.left, y: event.clientY - box.top });
  };

  return (
    <div className="space-y-3">
      <div
        ref={containerRef}
        className="relative h-[420px] sm:h-[520px] overflow-hidden rounded-sm border border-lavender/40 bg-lavender/10 shadow-xs md:h-[640px]"
      >
        <svg
          ref={svgRef}
          viewBox={`${view.x} ${view.y} ${view.width} ${view.height}`}
          preserveAspectRatio="xMidYMid meet"
          className="h-full w-full cursor-grab touch-none select-none active:cursor-grabbing"
          role="img"
          aria-label={t("Planta da 42 Luanda com os postos dos clusters")}
          {...handlers}
        >
          <BuildingLayer />

          {zones.map(({ cluster, zone }) => {
            const isSelected = cluster.id === selectedClusterId;
            const data = placedByCluster.get(cluster.id);
            const total = cluster.totalWorkstations ?? data?.placed.length ?? 0;

            return (
              <g key={cluster.id}>
                <rect
                  x={zone.room.x}
                  y={zone.room.y}
                  width={zone.room.width}
                  height={zone.room.height}
                  className={`cursor-pointer transition-colors ${
                    isSelected
                      ? "fill-turquoise/10 stroke-purple"
                      : "fill-purple/[0.02] stroke-lavender hover:fill-turquoise/[0.06]"
                  }`}
                  strokeWidth={isSelected ? 2 : 1}
                  onClick={() => !wasDragged() && onSelectCluster(cluster.id)}
                />

                {data?.placed.map((p) => {
                  const ws = data.byId.get(p.id);
                  if (!ws) return null;
                  return (
                    <StationShape
                      key={p.id}
                      placed={p}
                      workstation={ws}
                      zoom={zoom}
                      dimmed={isDimmed?.(ws) ?? false}
                      highlighted={isHighlighted?.(ws) ?? false}
                      isMe={isMe(ws)}
                      onClick={() => !wasDragged() && onSelectWorkstation(ws.id)}
                      onHover={(e) => showTooltip(ws, e)}
                      onLeave={() => setHovered(null)}
                    />
                  );
                })}

                <ZoneLabel
                  zone={zone}
                  name={cluster.name}
                  detail={`${cluster.available ?? 0}/${total}`}
                  selected={isSelected}
                  onClick={() => !wasDragged() && onSelectCluster(cluster.id)}
                />
              </g>
            );
          })}
        </svg>

        {/* Controlos de zoom */}
        <div className="absolute right-3 bottom-3 flex flex-col gap-1 rounded-sm border border-purple-dark bg-purple/95 p-1 shadow-lg backdrop-blur">
          <PlanButton icon="Plus" label={t("Aproximar")} onClick={() => zoomBy(1 / 1.4)} />
          <PlanButton icon="Minus" label={t("Afastar")} onClick={() => zoomBy(1.4)} />
          <PlanButton
            icon="Crosshair"
            label={t("Focar o cluster seleccionado")}
            onClick={focusSelected}
          />
          <PlanButton
            icon="Maximize2"
            label={t("Ver a escola inteira")}
            onClick={() => fitTo(PLAN_VIEWBOX, 0)}
          />
        </div>


        {hovered && (
          <StationTooltip ws={hovered.ws} x={hovered.x} y={hovered.y} isMe={isMe(hovered.ws)} />
        )}
      </div>

      {unplacedClusters.length > 0 && (
        <p className="text-xs text-gray">
          <Icon name="Info" size="xs" className="mr-1" />
          {t("Sem lugar na planta:")} {unplacedClusters.map((c) => c.name).join(", ")}.{" "}
          {t("Usa a vista Grelha para ver os postos destes clusters.")}
        </p>
      )}
    </div>
  );
}

/* ==========================================================================
   Edifício: paredes, salas, corredores e portas
   ========================================================================== */

function BuildingLayer() {
  return (
    <g className="pointer-events-none">
      <rect
        x={PLAN_ANNEX.x}
        y={PLAN_ANNEX.y}
        width={PLAN_ANNEX.width}
        height={PLAN_ANNEX.height}
        className="fill-surface/60 stroke-lavender"
        strokeWidth={1.5}
        strokeDasharray="4 3"
      />
      <path d={PLAN_OUTLINE} className="fill-surface stroke-purple-deep/80" strokeWidth={5} />

      {PLAN_CORRIDORS.map((c, i) => (
        <rect key={i} x={c.x} y={c.y} width={c.width} height={c.height} className="fill-lavender/25" />
      ))}

      {PLAN_ROOMS.map((room) => (
        <RoomShape key={room.key} room={room} />
      ))}

      {PLAN_WALLS.map((w, i) => (
        <line
          key={i}
          x1={w.x1}
          y1={w.y1}
          x2={w.x2}
          y2={w.y2}
          className="stroke-purple-deep/60"
          strokeWidth={2.5}
        />
      ))}

      {PLAN_DOORS.map((d, i) => (
        <line
          key={i}
          x1={d.x1}
          y1={d.y1}
          x2={d.x2}
          y2={d.y2}
          className="stroke-surface"
          strokeWidth={4}
        />
      ))}
    </g>
  );
}

function RoomShape({ room }: { room: PlanRoom }) {
  const { t } = useI18n();
  const { x, y, width, height } = room.rect;
  const label = roomLabelLayout(room);
  const cx = x + width / 2;
  const cy = y + height / 2;

  return (
    <g>
      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        className="fill-lavender/[0.08] stroke-purple-deep/60"
        strokeWidth={2}
      />
      <RoomDecor room={room} />
      {label && (
        <text
          x={cx}
          y={cy}
          transform={label.vertical ? `rotate(-90 ${cx} ${cy})` : undefined}
          textAnchor="middle"
          dominantBaseline="middle"
          className="fill-purple-deep/60 font-mono font-bold tracking-widest uppercase"
          fontSize={label.fontSize}
        >
          {label.lines.map((line, i) => (
            <tspan key={i} x={cx} dy={i === 0 ? -((label.lines.length - 1) * label.fontSize * 1.25) / 2 : label.fontSize * 1.25}>
              {t(line)}
            </tspan>
          ))}
        </text>
      )}
    </g>
  );
}

// Desenho simples do mobiliário, para reconhecer cada sala
function RoomDecor({ room }: { room: PlanRoom }) {
  const { x, y, width, height } = room.rect;
  const decor = "stroke-purple-deep/20 fill-none";

  if (room.kind === "auditorium") {
    const rows = 9;
    const cols = 14;
    return (
      <g className={decor} strokeWidth={0.8}>
        {Array.from({ length: rows }).map((_, r) =>
          Array.from({ length: cols }).map((__, c) => (
            <rect
              key={`${r}-${c}`}
              x={x + 14 + c * ((width - 28) / cols)}
              y={y + 16 + r * ((height - 40) / rows)}
              width={((width - 28) / cols) * 0.6}
              height={((height - 40) / rows) * 0.55}
            />
          )),
        )}
      </g>
    );
  }

  if (room.kind === "meeting") {
    const tables = width > 200 ? 4 : 2;
    return (
      <g className={decor} strokeWidth={1}>
        {Array.from({ length: tables }).map((_, i) => (
          <rect
            key={i}
            x={x + 25 + i * ((width - 50) / tables) + ((width - 50) / tables - 22) / 2}
            y={y + 22}
            width={22}
            height={height - 50}
            rx={3}
          />
        ))}
      </g>
    );
  }

  if (room.kind === "stairs") {
    const steps = Math.floor(width / 9);
    return (
      <g className={decor} strokeWidth={1}>
        {Array.from({ length: steps }).map((_, i) => (
          <line key={i} x1={x + 6 + i * 9} y1={y + 6} x2={x + 6 + i * 9} y2={y + height - 6} />
        ))}
      </g>
    );
  }

  if (room.kind === "elevator") {
    return (
      <g className={decor} strokeWidth={1}>
        <line x1={x + 6} y1={y + 6} x2={x + width - 6} y2={y + height - 6} />
        <line x1={x + width - 6} y1={y + 6} x2={x + 6} y2={y + height - 6} />
      </g>
    );
  }

  return null;
}

/* ==========================================================================
   Clusters e postos
   ========================================================================== */

function ZoneLabel({
  zone,
  name,
  detail,
  selected,
  onClick,
}: {
  zone: PlanClusterZone;
  name: string;
  detail: string;
  selected: boolean;
  onClick: () => void;
}) {
  const text = `${name.toUpperCase()}  ${detail}`;
  const width = text.length * 5.6 + 16;

  return (
    <g className="cursor-pointer" onClick={onClick}>
      <rect
        x={zone.label.x - width / 2}
        y={zone.label.y - 8}
        width={width}
        height={16}
        rx={2}
        className={selected ? "fill-purple" : "fill-surface stroke-lavender"}
        strokeWidth={1}
      />
      <text
        x={zone.label.x}
        y={zone.label.y + 0.5}
        textAnchor="middle"
        dominantBaseline="middle"
        className={`font-mono font-black tracking-wider ${
          selected ? "fill-white" : "fill-purple-deep"
        }`}
        fontSize={9}
      >
        {text}
      </text>
    </g>
  );
}

function StationShape({
  placed,
  workstation,
  zoom,
  dimmed,
  highlighted,
  isMe,
  onClick,
  onHover,
  onLeave,
}: {
  placed: PlacedStation;
  workstation: FloorPlanStation;
  zoom: number;
  dimmed: boolean;
  highlighted: boolean;
  isMe: boolean;
  onClick: () => void;
  onHover: (e: React.PointerEvent) => void;
  onLeave: () => void;
}) {
  const { x, y, width, height } = placed;
  const cx = x + width / 2;
  const cy = y + height / 2;
  const occupied = !!workstation.occupancy?.occupied;
  const issues = workstation.issues?.length ?? 0;
  const showHost = zoom >= ZOOM_SHOW_HOST;
  const showLogin = zoom >= ZOOM_SHOW_LOGIN && occupied;

  return (
    <g
      className={`cursor-pointer transition-opacity ${dimmed ? "opacity-15" : "opacity-100"}`}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      onPointerMove={onHover}
      onPointerLeave={onLeave}
    >
      {(highlighted || isMe) && (
        <rect
          x={x - 3}
          y={y - 3}
          width={width + 6}
          height={height + 6}
          rx={3}
          className={`animate-pulse fill-none ${isMe ? "stroke-turquoise" : "stroke-purple"}`}
          strokeWidth={isMe ? 2.5 : 2}
        />
      )}
      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        rx={1.5}
        className={`${healthStyle(workstation.health).shape} hover:stroke-purple-deep`}
        strokeWidth={1}
      />

      {/* Ocupado: um ponto no lugar de quem está sentado */}
      {occupied && !showLogin && (
        <circle
          cx={cx}
          cy={cy}
          r={Math.min(width, height) / 3.2}
          className={isMe ? MY_SEAT_FILL : OCCUPIED_FILL}
        />
      )}

      {issues > 0 && (
        <circle cx={x} cy={y} r={2.6} className={`${TICKET_FILL} stroke-surface`} strokeWidth={0.6} />
      )}

      {showHost && (
        <text
          x={cx}
          y={showLogin ? cy - 1.6 : cy + 0.3}
          textAnchor="middle"
          dominantBaseline="middle"
          className="pointer-events-none fill-purple-deep font-mono font-bold"
          fontSize={Math.min(4.2, width / 5)}
        >
          {workstation.host}
        </text>
      )}
      {showLogin && (
        <text
          x={cx}
          y={cy + 2.6}
          textAnchor="middle"
          dominantBaseline="middle"
          className="pointer-events-none fill-purple font-mono font-black"
          fontSize={Math.min(3.6, width / 6)}
        >
          {isMe ? "EU" : workstation.occupancy?.login}
        </text>
      )}
    </g>
  );
}

function StationTooltip({
  ws,
  x,
  y,
  isMe,
}: {
  ws: FloorPlanStation;
  x: number;
  y: number;
  isMe: boolean;
}) {
  const { t } = useI18n();
  const issues = ws.issues?.length ?? 0;

  return (
    <div
      className="pointer-events-none absolute z-10 min-w-40 rounded-sm border border-lavender/40 bg-surface p-2.5 text-xs shadow-xl"
      style={{ left: x + 14, top: y + 14 }}
    >
      <div className="font-mono font-black text-purple-deep">{ws.host}</div>
      <div className="mt-0.5 text-gray">
        {t(healthStyle(ws.health).label)}
        {ws.row != null && ws.seat != null && ` · ${t("Fila")} ${ws.row}, ${t("Lugar")} ${ws.seat}`}
      </div>
      <div className="mt-1 font-mono">
        {isMe ? (
          <span className="font-black text-purple">{t("O teu lugar")}</span>
        ) : ws.occupancy?.occupied ? (
          <span className="font-bold text-purple">@{ws.occupancy.login}</span>
        ) : (
          <span className="font-bold text-emerald-600">{t("Livre")}</span>
        )}
      </div>
      {issues > 0 && <div className="mt-1 font-bold text-red-600">{t("Problema reportado")}</div>}
    </div>
  );
}

function PlanButton({
  icon,
  label,
  onClick,
}: {
  icon: string;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      className="rounded-sm bg-purple-dark p-2 text-turquoise transition-colors hover:bg-turquoise hover:text-purple"
    >
      <Icon name={icon} size="sm" />
    </button>
  );
}

/* ==========================================================================
   Zoom e deslocação (roda do rato, arrastar, pinça e botões)
   ========================================================================== */

function clampView(view: PlanRect): PlanRect {
  const width = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, view.width));
  const height = (width / view.width) * view.height;
  const cx = view.x + view.width / 2;
  const cy = view.y + view.height / 2;
  // O centro fica sempre dentro da planta
  const clampedCx = Math.min(PLAN_VIEWBOX.x + PLAN_VIEWBOX.width, Math.max(PLAN_VIEWBOX.x, cx));
  const clampedCy = Math.min(PLAN_VIEWBOX.y + PLAN_VIEWBOX.height, Math.max(PLAN_VIEWBOX.y, cy));
  return { x: clampedCx - width / 2, y: clampedCy - height / 2, width, height };
}

function usePlanViewport() {
  const svgRef = useRef<SVGSVGElement>(null);
  const [view, setView] = useState<PlanRect>(PLAN_VIEWBOX);
  const viewRef = useRef(view);
  const animation = useRef<number | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{
    view: PlanRect;
    matrix: DOMMatrix;
    startX: number;
    startY: number;
    distance: number;
    moved: boolean;
  } | null>(null);
  const dragged = useRef(false);

  const apply = useCallback((next: PlanRect) => {
    const clamped = clampView(next);
    viewRef.current = clamped;
    setView(clamped);
  }, []);

  const stopAnimation = () => {
    if (animation.current != null) cancelAnimationFrame(animation.current);
    animation.current = null;
  };

  // Ponto do ecrã → coordenadas da planta, com a transformação indicada (ou a actual)
  const toPlan = useCallback((clientX: number, clientY: number, matrix?: DOMMatrix) => {
    const svg = svgRef.current;
    const m = matrix ?? svg?.getScreenCTM()?.inverse();
    if (!svg || !m) return { x: 0, y: 0 };
    const point = new DOMPoint(clientX, clientY).matrixTransform(m);
    return { x: point.x, y: point.y };
  }, []);

  const zoomAround = useCallback(
    (factor: number, center: { x: number; y: number }, base = viewRef.current) => {
      apply({
        x: center.x - (center.x - base.x) * factor,
        y: center.y - (center.y - base.y) * factor,
        width: base.width * factor,
        height: base.height * factor,
      });
    },
    [apply],
  );

  const zoomBy = useCallback(
    (factor: number) => {
      stopAnimation();
      const v = viewRef.current;
      zoomAround(factor, { x: v.x + v.width / 2, y: v.y + v.height / 2 });
    },
    [zoomAround],
  );

  const fitTo = useCallback((rect: PlanRect, padding: number) => {
    stopAnimation();
    const svg = svgRef.current;
    const aspect = svg ? svg.clientWidth / Math.max(svg.clientHeight, 1) : 1.25;
    let width = rect.width + padding * 2;
    let height = rect.height + padding * 2;
    if (width / height > aspect) height = width / aspect;
    else width = height * aspect;
    const target = clampView({
      x: rect.x + rect.width / 2 - width / 2,
      y: rect.y + rect.height / 2 - height / 2,
      width,
      height,
    });

    const from = viewRef.current;
    const start = performance.now();
    const duration = 380;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const ease = 1 - Math.pow(1 - t, 3);
      const lerp = (a: number, b: number) => a + (b - a) * ease;
      const next = {
        x: lerp(from.x, target.x),
        y: lerp(from.y, target.y),
        width: lerp(from.width, target.width),
        height: lerp(from.height, target.height),
      };
      viewRef.current = next;
      setView(next);
      animation.current = t < 1 ? requestAnimationFrame(step) : null;
    };
    animation.current = requestAnimationFrame(step);
  }, []);

  // Roda do rato: o listener tem de ser não-passivo para impedir o scroll da página
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      stopAnimation();
      const factor = Math.exp(event.deltaY * 0.0015);
      zoomAround(factor, toPlan(event.clientX, event.clientY));
    };
    svg.addEventListener("wheel", onWheel, { passive: false });
    return () => svg.removeEventListener("wheel", onWheel);
  }, [toPlan, zoomAround]);

  useEffect(() => () => stopAnimation(), []);

  const startGesture = () => {
    const matrix = svgRef.current?.getScreenCTM()?.inverse();
    if (!matrix) return;
    const pts = Array.from(pointers.current.values());
    const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length;
    const cy = pts.reduce((s, p) => s + p.y, 0) / pts.length;
    const distance = pts.length > 1 ? Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) : 0;
    gesture.current = {
      view: viewRef.current,
      matrix,
      startX: cx,
      startY: cy,
      distance,
      moved: gesture.current?.moved ?? false,
    };
  };

  const handlers = {
    onPointerDown: (event: React.PointerEvent<SVGSVGElement>) => {
      stopAnimation();
      pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pointers.current.size === 1) {
        dragged.current = false;
        gesture.current = null;
      }
      startGesture();
    },
    onPointerMove: (event: React.PointerEvent<SVGSVGElement>) => {
      if (!pointers.current.has(event.pointerId) || !gesture.current) return;
      pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });

      const g = gesture.current;
      const pts = Array.from(pointers.current.values());
      const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length;
      const cy = pts.reduce((s, p) => s + p.y, 0) / pts.length;

      if (!g.moved && Math.hypot(cx - g.startX, cy - g.startY) < DRAG_THRESHOLD && pts.length < 2) {
        return;
      }
      if (!g.moved) {
        g.moved = true;
        dragged.current = true;
        // Só agora captura o ponteiro: um toque simples continua a chegar ao posto
        event.currentTarget.setPointerCapture(event.pointerId);
      }

      const start = toPlan(g.startX, g.startY, g.matrix);
      const current = toPlan(cx, cy, g.matrix);

      if (pts.length > 1 && g.distance > 0) {
        const distance = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        const factor = g.distance / Math.max(distance, 1);
        apply({
          x: start.x - (current.x - g.view.x) * factor,
          y: start.y - (current.y - g.view.y) * factor,
          width: g.view.width * factor,
          height: g.view.height * factor,
        });
      } else {
        apply({
          ...g.view,
          x: g.view.x - (current.x - start.x),
          y: g.view.y - (current.y - start.y),
        });
      }
    },
    onPointerUp: (event: React.PointerEvent<SVGSVGElement>) => {
      pointers.current.delete(event.pointerId);
      if (pointers.current.size > 0) startGesture();
      else gesture.current = null;
    },
    onPointerCancel: (event: React.PointerEvent<SVGSVGElement>) => {
      pointers.current.delete(event.pointerId);
      if (pointers.current.size === 0) gesture.current = null;
    },
  };

  const zoom = PLAN_VIEWBOX.width / view.width;
  const wasDragged = useCallback(() => dragged.current, []);

  return { svgRef, view, zoom, zoomBy, fitTo, wasDragged, handlers };
}
