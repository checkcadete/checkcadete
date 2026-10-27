"use client";

import React from "react";

export interface GridProps extends React.HTMLAttributes<HTMLDivElement> {
  cols?: 1 | 2 | 3 | 4 | 6 | 12;
  gap?: "xs" | "sm" | "md" | "lg" | "xl";
}

const colsClasses = {
  1: "grid-cols-1",
  2: "grid-cols-1 sm:grid-cols-2",
  3: "grid-cols-1 md:grid-cols-3",
  4: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4",
  6: "grid-cols-2 sm:grid-cols-3 lg:grid-cols-6",
  12: "grid-12",
};

const gapClasses = {
  xs: "gap-xs",
  sm: "gap-sm",
  md: "gap-md",
  lg: "gap-lg",
  xl: "gap-xl",
};

/**
 * ISSUE-008: 12-Column Grid Component
 */
export function Grid({ cols = 12, gap = "md", children, className = "", ...props }: GridProps) {
  return (
    <div className={`grid ${colsClasses[cols]} ${gapClasses[gap]} ${className}`} {...props}>
      {children}
    </div>
  );
}

export interface ColProps extends React.HTMLAttributes<HTMLDivElement> {
  span?: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;
  smSpan?: 1 | 2 | 3 | 4 | 6 | 12;
  mdSpan?: 1 | 2 | 3 | 4 | 6 | 8 | 12;
  lgSpan?: 1 | 2 | 3 | 4 | 6 | 8 | 9 | 12;
  xlSpan?: 1 | 2 | 3 | 4 | 6 | 12;
}

export function Col({
  span = 12,
  smSpan,
  mdSpan,
  lgSpan,
  xlSpan,
  children,
  className = "",
  ...props
}: ColProps) {
  const spanClass = `col-span-${span}`;
  const smClass = smSpan ? `sm:col-span-${smSpan}` : "";
  const mdClass = mdSpan ? `md:col-span-${mdSpan}` : "";
  const lgClass = lgSpan ? `lg:col-span-${lgSpan}` : "";
  const xlClass = xlSpan ? `xl:col-span-${xlSpan}` : "";

  return (
    <div
      className={`${spanClass} ${smClass} ${mdClass} ${lgClass} ${xlClass} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
