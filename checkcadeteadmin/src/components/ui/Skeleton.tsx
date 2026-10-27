"use client";

import React from "react";

export interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "text" | "circular" | "rectangular";
  width?: string | number;
  height?: string | number;
}

/**
 * Standardized Skeleton component adhering to ISSUE-012 (Motion Guidelines)
 * Shimmer pulse loading indicator for async UI loading.
 */
export function Skeleton({
  variant = "text",
  width,
  height,
  className = "",
  style,
  ...props
}: SkeletonProps) {
  const variantClass =
    variant === "circular"
      ? "rounded-[var(--radius-full)]"
      : variant === "rectangular"
        ? "rounded-[var(--radius-md)]"
        : "rounded-[var(--radius-sm)] h-4 w-full";

  return (
    <div
      className={`animate-skeleton ${variantClass} ${className}`}
      style={{
        width,
        height,
        ...style,
      }}
      {...props}
    />
  );
}
