"use client";

import React, { useState } from "react";
import { TransformWrapper, TransformComponent } from "react-zoom-pan-pinch";
import { Icon } from "@/components/common/Icon";
import { RoomZone, ClusterZone, DeskItem, MapFilterCategory } from "@/shared/types/map";
import { MapCanvas } from "./MapCanvas";

interface IndoorMapProps {
  rooms: RoomZone[];
  clusters: ClusterZone[];
  currentUserLogin?: string;
  highlightedCadetLogin?: string | null;
  onSelectDesk?: (desk: DeskItem) => void;
}

export const IndoorMap: React.FC<IndoorMapProps> = ({
  rooms,
  clusters,
  currentUserLogin = "marvin",
  highlightedCadetLogin,
  onSelectDesk,
}) => {
  const [activeFilter, setActiveFilter] = useState<MapFilterCategory>("all");
  const [selectedRoom, setSelectedRoom] = useState<RoomZone | null>(null);
  const [selectedDesk, setSelectedDesk] = useState<DeskItem | null>(null);

  const handleSelectDesk = (desk: DeskItem) => {
    setSelectedDesk(desk);
    if (onSelectDesk) {
      onSelectDesk(desk);
    }
  };

  return (
    <div className="relative w-full bg-purple-deep border border-purple-dark rounded-sm shadow-xl overflow-hidden flex flex-col">
      {/* Top Filter Bar */}
      <div className="bg-purple p-3 border-b border-purple-dark flex flex-wrap items-center justify-between gap-3 z-10">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 max-w-full min-w-0">
          {[
            { id: "all", label: "Todos", icon: "LayoutGrid" },
            { id: "clusters", label: "Clusters", icon: "Monitor" },
            { id: "auditoriums", label: "Auditórios", icon: "Users" },
            { id: "services", label: "Serviços", icon: "Coffee" },
            { id: "recreation", label: "Lazer", icon: "Sparkles" },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => setActiveFilter(item.id as MapFilterCategory)}
              className={`px-3 py-1.5 text-xs font-bold uppercase rounded-sm flex shrink-0 items-center gap-1.5 whitespace-nowrap transition-all ${activeFilter === item.id
                  ? "bg-turquoise text-purple shadow-sm"
                  : "bg-purple-dark/60 text-lavender hover:bg-purple-dark hover:text-white"
                }`}
            >
              <Icon name={item.icon as any} size="xs" />
              {item.label}
            </button>
          ))}
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono text-lavender">
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-white border border-gray-400" /> Livre
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-purple border border-turquoise" /> Ocupado
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-turquoise animate-pulse" /> Teu Lugar
          </span>
        </div>
      </div>

      {/* Main Interactive Map Surface with Zoom/Pan */}
      <div className="relative w-full h-[min(520px,65dvh)] sm:h-[600px] bg-slate-900 cursor-grab active:cursor-grabbing">
        <TransformWrapper
          initialScale={1}
          minScale={0.6}
          maxScale={4}
          centerOnInit={true}
          wheel={{ step: 0.1 }}
        >
          {({ zoomIn, zoomOut, resetTransform }) => (
            <>
              {/* Floating Zoom Controls */}
              <div className="absolute bottom-4 right-4 z-20 flex flex-col gap-2 bg-purple/90 backdrop-blur-md p-1.5 rounded-sm border border-purple-dark shadow-2xl">
                <button
                  onClick={() => zoomIn()}
                  title="Aumentar Zoom"
                  className="p-2 bg-purple-dark text-turquoise hover:bg-turquoise hover:text-purple rounded-sm transition-colors"
                >
                  <Icon name="Plus" size="sm" />
                </button>
                <button
                  onClick={() => zoomOut()}
                  title="Diminuir Zoom"
                  className="p-2 bg-purple-dark text-turquoise hover:bg-turquoise hover:text-purple rounded-sm transition-colors"
                >
                  <Icon name="Minus" size="sm" />
                </button>
                <button
                  onClick={() => resetTransform()}
                  title="Resetar Posição"
                  className="p-2 bg-purple-dark text-turquoise hover:bg-turquoise hover:text-purple rounded-sm transition-colors"
                >
                  <Icon name="RefreshCw" size="sm" />
                </button>
              </div>

              {/* SVG Canvas Wrapper */}
              <TransformComponent
                wrapperStyle={{ width: "100%", height: "100%" }}
                contentStyle={{ width: "100%", height: "100%" }}
              >
                <MapCanvas
                  rooms={rooms}
                  clusters={clusters}
                  selectedRoomId={selectedRoom?.id}
                  activeFilter={activeFilter}
                  currentUserLogin={currentUserLogin}
                  highlightedCadetLogin={highlightedCadetLogin}
                  onSelectRoom={(room) => setSelectedRoom(room)}
                  onSelectDesk={handleSelectDesk}
                />
              </TransformComponent>
            </>
          )}
        </TransformWrapper>

        {/* Selected Room Popup Modal */}
        {selectedRoom && (
          <div className="absolute bottom-4 left-4 right-20 sm:right-auto z-20 sm:max-w-xs max-h-[calc(100%-2rem)] overflow-y-auto bg-purple/95 border border-turquoise p-4 rounded-sm shadow-2xl backdrop-blur-md text-white animate-fade-in">
            <div className="flex items-center justify-between gap-2 border-b border-lavender/20 pb-2 mb-2">
              <h3 className="font-heading font-black text-sm text-turquoise uppercase min-w-0 break-words">
                _{selectedRoom.name}
              </h3>
              <button
                onClick={() => setSelectedRoom(null)}
                className="text-lavender hover:text-white shrink-0"
              >
                <Icon name="X" size="xs" />
              </button>
            </div>
            <p className="text-xs text-lavender mb-2">
              {selectedRoom.description || `Zona oficial da 42 Luanda: Categoria ${selectedRoom.category}.`}
            </p>
            <span className="inline-block px-2 py-0.5 text-[10px] font-mono uppercase bg-turquoise/20 text-turquoise rounded-sm">
              {selectedRoom.category}
            </span>
          </div>
        )}
      </div>

      {/* Selected Desk Banner */}
      {selectedDesk && (
        <div className="bg-purple p-3 border-t border-purple-dark flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <Icon name="Monitor" size="sm" className="text-turquoise shrink-0" />
            <span className="text-white font-mono font-bold">
              Lugar: <span className="text-turquoise break-all">{selectedDesk.seatCode}</span>
            </span>
            {selectedDesk.cadetLogin ? (
              <span className="text-lavender break-words">
                (Ocupado por @<strong className="text-white break-all">{selectedDesk.cadetLogin}</strong>)
              </span>
            ) : (
              <span className="text-emerald-400 font-bold bg-emerald-500/10 px-2 py-0.5 rounded-sm">
                Livre para Reserva
              </span>
            )}
          </div>
          <button
            onClick={() => setSelectedDesk(null)}
            className="text-lavender hover:text-white font-bold"
          >
            Fechar
          </button>
        </div>
      )}
    </div>
  );
};
