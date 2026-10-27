"use client";

import React from "react";
import { Icon } from "./Icon";

export type BadgeVariant =
  | "primary"
  | "secondary"
  | "success"
  | "warning"
  | "error"
  | "destructive"
  | "info"
  | "outline"
  | "brand";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  icon?: string;
  size?: "sm" | "md";
  showPrefix?: boolean;
}

/**
 * O fundo destas variantes é a cor a 15–20% de opacidade, ou seja quase o fundo
 * da superfície. No tema escuro os tons -400 leem-se bem; sobre branco ficavam
 * entre 1.67:1 e 2.77:1 — muito abaixo do mínimo AA de 4.5:1. Daí cada variante
 * ter agora um tom escuro por omissão e o tom vivo só em `dark:`.
 */
const variantClasses: Record<BadgeVariant, string> = {
  primary:
    "bg-module-accent/20 text-module-on-surface border border-module-accent/40 dark:bg-module-accent/15",
  brand: "bg-module-mid text-white border border-module-accent/50",
  secondary: "bg-module-mid/20 text-text-primary border border-module-mid/30",
  success: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30",
  warning: "bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30",
  error: "bg-red-500/15 text-red-600 dark:text-red-400 border border-red-500/30",
  destructive: "bg-red-500/15 text-red-600 dark:text-red-400 border border-red-500/30",
  info: "bg-module-accent/15 text-module-on-surface border border-module-accent/30",
  outline: "border border-border text-text-secondary bg-transparent",
};

/**
 * Standardized Badge component following 42 Luanda Brand System
 * - High-contrast uppercase tags, optional `_` prefix
 */
export function Badge({
  variant = "primary",
  icon,
  size = "md",
  showPrefix = true,
  children,
  className = "",
  ...props
}: BadgeProps) {
  const sizeClass =
    size === "sm"
      ? "px-2 py-0.5 text-[10px] gap-1 font-extrabold tracking-widest"
      : "px-3 py-1 text-xs gap-1.5 font-extrabold tracking-widest";

  return (
    <span
      className={`inline-flex items-center justify-center rounded-none uppercase select-none ${variantClasses[variant]} ${sizeClass} ${className}`}
      {...props}
    >
      {icon && <Icon name={icon} size="xs" />}
      {showPrefix && <span className="text-[#14E8C4]">_</span>}
      {children}
    </span>
  );
}
