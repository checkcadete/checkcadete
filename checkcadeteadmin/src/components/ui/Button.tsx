"use client";

import React from "react";
import { Icon, IconSize } from "./Icon";

export type ButtonVariant =
  "primary" | "secondary" | "outline" | "ghost" | "destructive" | "success" | "brand";

export type ButtonSize = "xs" | "sm" | "md" | "lg";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  iconLeft?: string;
  iconRight?: string;
  isLoading?: boolean;
  fullWidth?: boolean;
  cutCorner?: boolean;
}

const variantClasses: Record<ButtonVariant, string> = {
  // Primary: 42 Luanda signature block button (Deep Purple + Vibrant Violet hover + Cyan accent glow)
  primary:
    "bg-module-deep text-white border border-module-accent/40 hover:bg-module-mid hover:border-module-accent hover:shadow-lg active:scale-95 text-module-accent",
  // Brand: Solid gradient block
  // O gradiente acabava no tom vivo do acento: texto branco nesse extremo
  // dava 1.57:1, ilegível. O --color-module-accent-deep é a versão escura do
  // mesmo acento e leva o branco acima de 5:1.
  brand:
    "bg-gradient-to-r from-module-accent-from to-module-accent-deep text-white hover:opacity-95 shadow-md active:scale-95",
  secondary:
    "bg-module-mid/15 text-module-on-surface dark:text-module-accent dark:bg-module-mid/30 hover:bg-module-mid/25 border border-module-mid/30",
  outline:
    "bg-module-accent text-module-accent-fg hover:bg-module-accent/90 shadow-md active:scale-95 border-2 border-module-accent",
  ghost:
    "bg-transparent text-text-primary hover:bg-module-mid/10 hover:text-module-on-surface dark:hover:text-module-accent",
  destructive: "bg-error text-error-foreground hover:opacity-90 shadow-xs",
  success: "bg-success text-success-foreground hover:opacity-90 shadow-xs",
};

const sizeClasses: Record<ButtonSize, string> = {
  xs: "h-7 px-2.5 text-[10px] sm:text-[11px] font-bold tracking-wide uppercase gap-1.5",
  sm: "h-8 px-3 text-[11px] sm:text-xs font-extrabold tracking-wider uppercase gap-1.5",
  md: "h-9 px-3.5 sm:px-4 text-xs font-extrabold tracking-wider uppercase gap-2",
  lg: "h-10 px-4 sm:px-5 text-xs sm:text-sm font-black tracking-wider uppercase gap-2.5",
};

const iconSizeMap: Record<ButtonSize, IconSize> = {
  xs: "xs",
  sm: "xs",
  md: "sm",
  lg: "md",
};

/**
 * Standardized Button component following 42 Luanda Brand System
 * - High-contrast solid blocks, sharp edges, clip-cut options
 * - Uppercase bold typography
 */
export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = "primary",
      size = "md",
      iconLeft,
      iconRight,
      isLoading = false,
      fullWidth = false,
      cutCorner = false,
      children,
      className = "",
      disabled,
      style,
      ...props
    },
    ref,
  ) => {
    const iconSize = iconSizeMap[size];

    const cutCornerStyle = cutCorner
      ? { clipPath: "polygon(0 0, calc(100% - 10px) 0, 100% 10px, 100% 100%, 0 100%)" }
      : {};

    return (
      <button
        ref={ref}
        disabled={(disabled ?? false) || isLoading}
        style={{ ...cutCornerStyle, ...style }}
        className={`focus-ring interactive-hover interactive-press inline-flex cursor-pointer items-center justify-center font-extrabold whitespace-nowrap transition-all duration-300 select-none disabled:pointer-events-none disabled:transform-none disabled:opacity-60 disabled:shadow-none ${variantClasses[variant]} ${sizeClasses[size]} ${fullWidth ? "w-full" : ""} ${className}`}
        {...props}
      >
        {isLoading ? (
          <Icon name="Loader2" size={iconSize} className="animate-spin" ariaLabel="Carregando" />
        ) : (
          iconLeft && <Icon name={iconLeft} size={iconSize} />
        )}
        {children && <span>{children}</span>}
        {!isLoading && iconRight && <Icon name={iconRight} size={iconSize} />}
      </button>
    );
  },
);

Button.displayName = "Button";
