import React from "react";
import { RoomZone, ClusterZone, DeskItem, MapFilterCategory } from "@/shared/types/map";
import { Grid } from "./Grid";
import { Wall } from "./Wall";
import { Door } from "./Door";
import { Corridor } from "./Corridor";
import { Room } from "./Room";
import { Cluster } from "./Cluster";

interface MapCanvasProps {
  rooms: RoomZone[];
  clusters: ClusterZone[];
  selectedRoomId?: string | null;
  activeFilter?: MapFilterCategory;
  currentUserLogin?: string;
  highlightedCadetLogin?: string | null;
  onSelectRoom?: (room: RoomZone) => void;
  onSelectDesk?: (desk: DeskItem) => void;
}

export const MapCanvas: React.FC<MapCanvasProps> = ({
  rooms,
  clusters,
  selectedRoomId,
  activeFilter = 'all',
  currentUserLogin,
  highlightedCadetLogin,
  onSelectRoom,
  onSelectDesk,
}) => {
  return (
    <svg
      viewBox="0 0 1000 700"
      className="w-full h-full min-w-[700px] select-none bg-surface rounded-sm"
      style={{ touchAction: "none" }}
    >
      {/* Background Grid Pattern Layer */}
      <Grid />

      {/* Corridor Floor Layer */}
      <Corridor showPathLine={true} />

      {/* Wall Architecture Layer */}
      <Wall />

      {/* Door Access Layer */}
      <Door />

      {/* Rooms Layer */}
      <g id="layer-rooms">
        {rooms.map((room) => (
          <Room
            key={room.id}
            room={room}
            isSelected={selectedRoomId === room.id}
            activeFilter={activeFilter}
            onClick={onSelectRoom}
          />
        ))}
      </g>

      {/* Clusters & Desks Layer */}
      <g id="layer-clusters">
        {clusters.map((cluster) => (
          <Cluster
            key={cluster.id}
            cluster={cluster}
            currentUserLogin={currentUserLogin}
            highlightedCadetLogin={highlightedCadetLogin}
            onSelectDesk={onSelectDesk}
          />
        ))}
      </g>

      {/* Compass & Scale Legend */}
      <g transform="translate(930, 110)" className="pointer-events-none opacity-60">
        <circle r="16" className="fill-white stroke-purple" strokeWidth="1.5" />
        <path d="M 930 98 L 934 110 L 930 108 L 926 110 Z" className="fill-turquoise" />
        <text x="930" y="96" textAnchor="middle" className="font-mono text-[9px] font-black fill-purple">
          N
        </text>
      </g>
    </svg>
  );
};
