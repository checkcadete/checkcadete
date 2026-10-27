"use client";

import React from "react";

export interface ContainerProps extends React.HTMLAttributes<HTMLDivElement> {
  fluid?: boolean;
  size?: "sm" | "md" | "lg" | "xl" | "2xl" | "max";
}

/**
 * ISSUE-008: Grid Container Component
 * Supports Fluid and Fixed Layouts with responsive margins and paddings.
 */
export function Container({
  fluid = false,
  size,
  children,
  className = "",
  ...props
}: ContainerProps) {
  const containerClass = fluid ? "container-fluid" : "container-fixed";
  const sizeClass = size ? `max-w-[var(--container-${size})]` : "";

  return (
    <div className={`${containerClass} ${sizeClass} ${className}`} {...props}>
      {children}
    </div>
  );
}
