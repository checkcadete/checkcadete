import React from "react";

interface CorridorProps {
  showPathLine?: boolean;
}

export const Corridor: React.FC<CorridorProps> = ({ showPathLine = true }) => {
  return (
    <g id="layer-corridors">
      {/* Central Corridor Floor fill */}
      <rect x="220" y="210" width="600" height="50" className="fill-lavender/10" />
      <rect x="770" y="260" width="50" height="130" className="fill-lavender/10" />
      <rect x="730" y="390" width="90" height="90" className="fill-lavender/10" />
      <rect x="680" y="480" width="240" height="80" className="fill-lavender/10" />

      {/* Guide Path Line (Simulating the 1 -> 13 navigation trail in 42 Luanda Blueprint) */}
      {showPathLine && (
        <g id="navigation-path" className="pointer-events-none">
          <path
            d="M 90 260 L 90 150 L 250 150 L 250 235 L 795 235 L 795 330 L 755 330 L 755 435 L 880 435 L 880 520 L 840 520 L 840 610"
            className="stroke-red-500 fill-none stroke-dasharray-4"
            strokeWidth="2.5"
            strokeDasharray="6,4"
          />
          {/* Waypoint Markers matching the blueprint circles */}
          {[
            { id: 1, x: 90, y: 260 },
            { id: 3, x: 250, y: 150 },
            { id: 4, x: 250, y: 235 },
            { id: 5, x: 490, y: 235 },
            { id: 6, x: 490, y: 235 },
            { id: 7, x: 710, y: 235 },
            { id: 9, x: 755, y: 435 },
            { id: 10, x: 795, y: 330 },
            { id: 11, x: 740, y: 520 },
            { id: 12, x: 880, y: 435 },
            { id: 13, x: 840, y: 610 },
          ].map((pt) => (
            <g key={`waypoint-${pt.id}`} transform={`translate(${pt.x}, ${pt.y})`}>
              <circle r="9" className="fill-turquoise stroke-purple-deep" strokeWidth="1.5" />
              <text y="3" textAnchor="middle" className="font-mono text-[9px] font-black fill-purple-deep">
                {pt.id}
              </text>
            </g>
          ))}
        </g>
      )}
    </g>
  );
};
