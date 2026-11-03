"use client";

import React from "react";

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  elevation?: "none" | "xs" | "sm" | "md" | "lg" | "xl";
  radius?: "none" | "sm" | "md" | "lg" | "xl";
  interactive?: boolean;
  cutCorner?: boolean;
  accentBar?: boolean;
}

const elevationClasses = {
  none: "shadow-none",
  xs: "shadow-xs",
  sm: "shadow-sm",
  md: "shadow-md",
  lg: "shadow-lg",
  xl: "shadow-xl",
};

const radiusClasses = {
  none: "rounded-none",
  sm: "rounded-sm",
  md: "rounded-md",
  lg: "rounded-lg",
  xl: "rounded-xl",
};

/**
 * Standardized Card component adhering to 42 Luanda Brand System
 * - Solid surfaces, sharp geometry, cut corner polygon clips
 * - Accent left turquoise bar signature option
 */
export const Card = React.forwardRef<HTMLDivElement, CardProps>(
  (
    {
      elevation = "sm",
      radius = "lg",
      interactive = false,
      cutCorner = false,
      accentBar = false,
      children,
      className = "",
      style,
      ...props
    },
    ref,
  ) => {
    const cutStyle = cutCorner
      ? { clipPath: "polygon(0 0, calc(100% - 20px) 0, 100% 20px, 100% 100%, 0 100%)" }
      : {};

    return (
      <div
        ref={ref}
        style={{ ...cutStyle, ...style }}
        className={`border-border bg-card text-card-foreground relative border transition-all duration-300 ${cutCorner ? "rounded-none" : radiusClasses[radius]} ${elevationClasses[elevation]} ${interactive ? "interactive-hover hover:border-module-accent/50 cursor-pointer" : ""} ${className}`}
        {...props}
      >
        {/* Accent Bar */}
        {accentBar && <div className="bg-module-accent absolute top-0 bottom-0 left-0 w-1.5" />}
        {children}
      </div>
    );
  },
);

Card.displayName = "Card";

export function CardHeader({ className = "", ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`border-border flex flex-col gap-1 border-b p-4 sm:p-5 ${className}`}
      {...props}
    />
  );
}

export function CardTitle({
  className = "",
  children,
  ...props
}: React.HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h3
      className={`text-text-primary flex items-center gap-2 text-sm font-black tracking-tight uppercase sm:text-base ${className}`}
      {...props}
    >
      <span className="text-module-accent">_</span>
      {children}
    </h3>
  );
}

export function CardDescription({
  className = "",
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>) {
  return <p className={`text-text-secondary text-xs leading-relaxed ${className}`} {...props} />;
}

export function CardContent({ className = "", ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={`p-4 sm:p-5 ${className}`} {...props} />;
}

export function CardFooter({ className = "", ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`border-border bg-secondary/30 flex flex-wrap items-center justify-between gap-4 rounded-b-[inherit] border-t p-4 sm:p-5 ${className}`}
      {...props}
    />
  );
}
