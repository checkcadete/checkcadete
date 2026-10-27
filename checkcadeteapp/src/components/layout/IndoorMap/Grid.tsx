import React from "react";

export const Grid: React.FC = () => {
  return (
    <g id="layer-grid" className="pointer-events-none opacity-20">
      <defs>
        <pattern id="indoor-grid-pattern" width="40" height="40" patternUnits="userSpaceOnUse">
          <path d="M 40 0 L 0 0 0 40" fill="none" stroke="var(--color-purple-dark)" strokeWidth="0.5" />
        </pattern>
        <pattern id="indoor-grid-dots" width="20" height="20" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1" fill="var(--color-lavender)" opacity="0.6" />
        </pattern>
      </defs>
      <rect width="1000" height="700" fill="url(#indoor-grid-pattern)" />
      <rect width="1000" height="700" fill="url(#indoor-grid-dots)" />
    </g>
  );
};
