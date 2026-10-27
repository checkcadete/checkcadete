import React from "react";

export const Wall: React.FC = () => {
  return (
    <g id="layer-walls" className="stroke-purple-deep fill-none" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      {/* Outer Perimeter Wall of 42 Luanda */}
      <path
        d="M 50 80 L 920 80 L 920 480 L 920 660 L 680 660 L 680 480 L 680 390 L 220 390 L 220 520 L 50 520 Z"
        className="stroke-purple-deep fill-purple/5"
        strokeWidth="4"
      />

      {/* Outer Pillar Accent Marks */}
      {[70, 150, 230, 310, 390, 470, 550, 630, 710, 790, 870].map((x) => (
        <rect key={`top-pillar-${x}`} x={x} y="74" width="16" height="6" className="fill-purple stroke-none" />
      ))}
      {[100, 180, 260, 340, 420, 500].map((y) => (
        <rect key={`left-pillar-${y}`} x="44" y={y} width="6" height="16" className="fill-purple stroke-none" />
      ))}

      {/* Internal Partition Walls */}
      {/* Wall separating Auditório Formal & Direction/Reception from Corridor */}
      <line x1="50" y1="210" x2="220" y2="210" strokeWidth="2.5" />
      <line x1="220" y1="80" x2="220" y2="390" strokeWidth="2.5" />

      {/* Wall separating Direction and Reception */}
      <line x1="50" y1="300" x2="220" y2="300" strokeWidth="2" />

      {/* Top Corridor Wall separating Copa & Auditório Informal from Hallway */}
      <line x1="220" y1="210" x2="820" y2="210" strokeWidth="2.5" />

      {/* Wall between Copa and Auditório Informal */}
      <line x1="400" y1="80" x2="400" y2="210" strokeWidth="2" />

      {/* Wall between Auditório Informal and Server Room */}
      <line x1="580" y1="80" x2="580" y2="210" strokeWidth="2" />

      {/* Wall separating Server Room from Right Section */}
      <line x1="820" y1="80" x2="820" y2="210" strokeWidth="2" />

      {/* Cluster Main Zone Enclosure Wall */}
      <line x1="220" y1="260" x2="820" y2="260" strokeWidth="2.5" />
      <line x1="820" y1="210" x2="820" y2="480" strokeWidth="2.5" />

      {/* Partition between Cluster 1 and Cluster 2 */}
      <line x1="520" y1="260" x2="520" y2="390" strokeWidth="1.5" strokeDasharray="4,4" />

      {/* Lower L-Wing Partitions (WC, Bocal, Biblioteca, Zone de Descompressão) */}
      <line x1="50" y1="440" x2="220" y2="440" strokeWidth="2" />
      <line x1="680" y1="480" x2="920" y2="480" strokeWidth="2.5" />
      <line x1="680" y1="560" x2="920" y2="560" strokeWidth="2" />
      <line x1="800" y1="560" x2="800" y2="660" strokeWidth="2" />
    </g>
  );
};
