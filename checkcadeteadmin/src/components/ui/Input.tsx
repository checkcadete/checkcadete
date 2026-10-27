"use client";

import React from "react";
import { Icon } from "./Icon";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
  iconLeft?: string;
  iconRight?: string;
  showPrefix?: boolean;
}

/**
 * Standardized Input component adhering to 42 Luanda Brand System
 * - Crisp borders, turquoise active focus ring, bold labels
 */
export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    {
      label,
      error,
      helperText,
      iconLeft,
      iconRight,
      showPrefix = true,
      className = "",
      id,
      disabled,
      ...props
    },
    ref,
  ) => {
    const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, "-") : undefined);

    return (
      <div className="flex w-full flex-col gap-1.5">
        {label && (
          <label
            htmlFor={inputId}
            className="text-text-primary flex items-center gap-1 text-xs font-black tracking-wider uppercase"
          >
            {showPrefix && <span className="text-module-accent">_</span>}
            {label}
          </label>
        )}
        <div className="relative flex w-full items-center">
          {iconLeft && (
            <span className="text-text-muted pointer-events-none absolute left-2.5">
              <Icon name={iconLeft} size="xs" />
            </span>
          )}
          <input
            ref={ref}
            id={inputId}
            disabled={disabled}
            className={`placeholder:text-text-muted focus-ring border-border bg-surface text-text-primary focus:border-module-accent h-9 w-full rounded-sm border text-xs transition-all duration-200 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50 ${iconLeft ? "pl-8" : "px-3"} ${iconRight ? "pr-8" : "px-3"} ${error ? "border-red-500 focus:border-red-500" : ""} ${className}`}
            {...props}
          />
          {iconRight && (
            <span className="text-text-muted pointer-events-none absolute right-2.5">
              <Icon name={iconRight} size="xs" />
            </span>
          )}
        </div>
        {error ? (
          <span className="flex items-center gap-1 text-xs font-semibold text-red-500">
            <Icon name="AlertCircle" size="xs" /> {error}
          </span>
        ) : helperText ? (
          <span className="text-text-muted text-xs">{helperText}</span>
        ) : null}
      </div>
    );
  },
);

Input.displayName = "Input";
