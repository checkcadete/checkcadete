import React from "react";
import { DeskItem } from "@/shared/types/map";

interface DeskProps {
  desk: DeskItem;
  isCurrentUser?: boolean;
  isHighlighted?: boolean;
  onSelectDesk?: (desk: DeskItem) => void;
}

export const Desk: React.FC<DeskProps> = ({ desk, isCurrentUser, isHighlighted, onSelectDesk }) => {
  const isOccupied = !!desk.cadetLogin;

  const getDeskStyles = () => {
    if (isCurrentUser) {
      return "fill-turquoise/35 stroke-turquoise stroke-2";
    }
    if (isHighlighted) {
      return "fill-amber-400/40 stroke-amber-500 stroke-2 animate-bounce";
    }
    if (isOccupied) {
      return "fill-purple/20 stroke-purple stroke-1.5 hover:fill-purple/30";
    }
    return "fill-white stroke-gray-300 stroke-1 hover:stroke-turquoise hover:fill-turquoise/10";
  };

  return (
    <g
      id={`desk-${desk.id}`}
      className="cursor-pointer transition-all duration-200 group"
      onClick={() => onSelectDesk && onSelectDesk(desk)}
    >
      {/* Desk Base Surface */}
      <rect
        x={desk.x}
        y={desk.y}
        width={desk.width}
        height={desk.height}
        rx="2"
        ry="2"
        className={`${getDeskStyles()}`}
      />

      {/* Monitor Display Screen Line */}
      <line
        x1={desk.x + 4}
        y1={desk.y + 4}
        x2={desk.x + desk.width - 4}
        y2={desk.y + 4}
        className={isCurrentUser ? "stroke-purple-deep" : isOccupied ? "stroke-purple" : "stroke-gray-400"}
        strokeWidth="2"
        strokeLinecap="round"
      />

      {/* Chair Indicator Circle */}
      <circle
        cx={desk.x + desk.width / 2}
        cy={desk.y + desk.height + 4}
        r="3"
        className={isCurrentUser ? "fill-turquoise" : isOccupied ? "fill-purple" : "fill-gray-300"}
      />

      {/* Cadet Login Text or Avatar Badge */}
      {isOccupied && (
        <text
          x={desk.x + desk.width / 2}
          y={desk.y + desk.height / 2 + 2}
          textAnchor="middle"
          dominantBaseline="middle"
          className="font-mono text-[8px] font-extrabold fill-purple-deep select-none pointer-events-none uppercase"
        >
          {isCurrentUser ? "EU" : desk.cadetLogin?.slice(0, 5)}
        </text>
      )}

      {/* Seat Code Label on Hover */}
      <title>{`${desk.seatCode} ${isOccupied ? `(@${desk.cadetLogin})` : "(Livre - Clique para Ocupar)"}`}</title>
    </g>
  );
};
