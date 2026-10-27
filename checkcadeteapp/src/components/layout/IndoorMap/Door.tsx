import React from "react";

export const Door: React.FC = () => {
  return (
    <g id="layer-doors" className="stroke-turquoise fill-none" strokeWidth="2">
      {/* Auditório Formal Door */}
      <path d="M 220 160 A 20 20 0 0 1 240 180" />
      <line x1="220" y1="160" x2="220" y2="180" strokeWidth="3" className="stroke-white" />

      {/* Reception / Direction Door */}
      <path d="M 220 240 A 20 20 0 0 1 240 260" />
      <line x1="220" y1="240" x2="220" y2="260" strokeWidth="3" className="stroke-white" />

      {/* Copa Door */}
      <path d="M 310 210 A 20 20 0 0 1 330 230" />
      <line x1="310" y1="210" x2="330" y2="210" strokeWidth="3" className="stroke-white" />

      {/* Auditório Informal Door */}
      <path d="M 620 210 A 20 20 0 0 1 640 230" />
      <line x1="620" y1="210" x2="640" y2="210" strokeWidth="3" className="stroke-white" />

      {/* Cluster Main Entry Doors */}
      <path d="M 460 260 A 20 20 0 0 1 480 280" />
      <line x1="460" y1="260" x2="480" y2="260" strokeWidth="3" className="stroke-white" />

      {/* Lower Wing Entry Door */}
      <path d="M 740 480 A 20 20 0 0 1 760 500" />
      <line x1="740" y1="480" x2="760" y2="480" strokeWidth="3" className="stroke-white" />
    </g>
  );
};
