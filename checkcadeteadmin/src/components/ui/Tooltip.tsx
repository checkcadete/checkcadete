"use client";

import React, { useState } from "react";

export interface TooltipProps {
  content: string;
  position?: "top" | "bottom" | "left" | "right";
  children: React.ReactNode;
}

const positionClasses = {
  top: "bottom-full left-1/2 -translate-x-1/2 mb-2xs",
  bottom: "top-full left-1/2 -translate-x-1/2 mt-2xs",
  left: "right-full top-1/2 -translate-y-1/2 mr-2xs",
  right: "left-full top-1/2 -translate-y-1/2 ml-2xs",
};

/**
 * Standardized Tooltip component adhering to:
 * - ISSUE-005: Radius SM (4px)
 * - ISSUE-006: Sombras MD
 * - ISSUE-012: Fast fade animation
 */
export function Tooltip({ content, position = "top", children }: TooltipProps) {
  const [visible, setVisible] = useState(false);

  return (
    <div
      className="relative inline-flex items-center"
      onMouseEnter={() => setVisible(true)}
      onMouseLeave={() => setVisible(false)}
      onFocus={() => setVisible(true)}
      onBlur={() => setVisible(false)}
    >
      {children}
      {visible && (
        <div
          role="tooltip"
          className={`px-sm py-2xs text-caption-lg animate-fade-in bg-text-primary text-text-inverse pointer-events-none absolute z-[var(--z-tooltip)] w-max max-w-[calc(100vw-2rem)] rounded-[var(--radius-tooltip)] font-medium whitespace-normal shadow-md sm:w-auto sm:max-w-none sm:whitespace-nowrap ${positionClasses[position]} `}
        >
          {content}
        </div>
      )}
    </div>
  );
}
