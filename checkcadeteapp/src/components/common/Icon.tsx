"use client";

import React from "react";
import * as LucideIcons from "lucide-react";

export type IconSize = "xs" | "sm" | "md" | "lg" | "xl";

export const ICON_SIZES: Record<IconSize, number> = {
  xs: 12,
  sm: 16,
  md: 20,
  lg: 24,
  xl: 32,
};

export interface IconProps extends React.SVGProps<SVGSVGElement> {
  name: string;
  size?: IconSize | number;
  strokeWidth?: number;
  className?: string;
  ariaLabel?: string;
}

export const Icon = React.forwardRef<SVGSVGElement, IconProps>(
  ({ name, size = "md", strokeWidth = 2, className = "", ariaLabel, ...props }, ref) => {
    const pixelSize = typeof size === "number" ? size : ICON_SIZES[size] || 20;

    const IconComponent =
      (LucideIcons as unknown as Record<string, React.ComponentType<LucideIcons.LucideProps>>)[
        name
      ] || LucideIcons.HelpCircle;

    const isDecorative = !ariaLabel;

    return (
      <IconComponent
        ref={ref}
        size={pixelSize}
        strokeWidth={strokeWidth}
        className={`inline-block flex-shrink-0 align-middle ${className}`}
        aria-hidden={isDecorative ? "true" : undefined}
        aria-label={ariaLabel}
        role={ariaLabel ? "img" : undefined}
        {...(props as LucideIcons.LucideProps)}
      />
    );
  },
);

Icon.displayName = "Icon";
