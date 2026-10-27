import React from "react";
import { RoomZone, MapFilterCategory } from "@/shared/types/map";

interface RoomProps {
  room: RoomZone;
  isSelected?: boolean;
  activeFilter?: MapFilterCategory;
  onClick?: (room: RoomZone) => void;
}

export const Room: React.FC<RoomProps> = ({ room, isSelected, activeFilter = 'all', onClick }) => {
  const isDimmed =
    activeFilter !== 'all' &&
    ((activeFilter === 'auditoriums' && room.category !== 'auditorium') ||
      (activeFilter === 'services' && room.category !== 'service') ||
      (activeFilter === 'recreation' && room.category !== 'recreation') ||
      (activeFilter === 'clusters' && room.category !== 'cluster'));

  const getCategoryColor = () => {
    switch (room.category) {
      case 'auditorium':
        return 'fill-sky/20 hover:fill-sky/40 stroke-sky';
      case 'service':
        return 'fill-purple/15 hover:fill-purple/35 stroke-purple';
      case 'recreation':
        return 'fill-mint/20 hover:fill-mint/40 stroke-mint';
      default:
        return 'fill-lavender/20 hover:fill-lavender/40 stroke-lavender';
    }
  };

  return (
    <g
      id={`room-${room.id}`}
      className={`cursor-pointer transition-all duration-300 ${isDimmed ? 'opacity-30' : 'opacity-100'}`}
      onClick={() => onClick && onClick(room)}
    >
      {/* Room Shape */}
      <rect
        x={room.x}
        y={room.y}
        width={room.width}
        height={room.height}
        rx="2"
        ry="2"
        className={`${getCategoryColor()} stroke-1.5 ${isSelected ? 'fill-turquoise/30 stroke-turquoise stroke-2 shadow-lg' : ''
          }`}
      />

      {/* Decorative inner pattern for auditoriums */}
      {room.category === 'auditorium' && (
        <g className="opacity-20 pointer-events-none">
          {[...Array(6)].map((_, i) => (
            <line
              key={`seat-row-${i}`}
              x1={room.x + 10}
              y1={room.y + 15 + i * 15}
              x2={room.x + room.width - 10}
              y2={room.y + 15 + i * 15}
              stroke="var(--color-purple)"
              strokeWidth="2"
              strokeDasharray="4,3"
            />
          ))}
        </g>
      )}

      {/* Room Label */}
      <text
        x={room.labelX ?? room.x + room.width / 2}
        y={room.labelY ?? room.y + room.height / 2}
        textAnchor="middle"
        dominantBaseline="middle"
        className={`font-heading font-black text-[11px] uppercase tracking-wider select-none pointer-events-none ${isSelected ? 'fill-purple-deep' : 'fill-purple-deep/80'
          }`}
      >
        {room.name}
      </text>

      {/* Selected Indicator Badge */}
      {isSelected && (
        <circle
          cx={room.x + room.width - 8}
          cy={room.y + 8}
          r="4"
          className="fill-turquoise animate-pulse"
        />
      )}
    </g>
  );
};
