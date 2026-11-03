"use client";

import React, { useEffect } from "react";
import { createPortal } from "react-dom";
import { Button } from "./Button";
import { useModuleScope } from "./ModuleScope";
import { Icon } from "./Icon";

export type ModalSize = "sm" | "md" | "lg" | "xl" | "2xl" | "3xl" | "4xl" | "full";

const MODAL_SIZES: Record<ModalSize, string> = {
  sm: "sm:max-w-[24rem]",
  md: "sm:max-w-[32rem]",
  lg: "sm:max-w-[40rem]",
  xl: "sm:max-w-[48rem]",
  "2xl": "sm:max-w-[52rem]",
  "3xl": "sm:max-w-[56rem]",
  "4xl": "sm:max-w-[64rem]",
  full: "sm:max-w-[95vw]",
};

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
  panelStyle?: React.CSSProperties;
  size?: ModalSize;
}

/**
 * Standardized Modal component adhering to 42 Luanda Brand System
 * - Signature diagonal top stripe
 * - Deep purple header, sharp polygon cut corner styling
 */
export function Modal({
  isOpen,
  onClose,
  title,
  description,
  children,
  footer,
  className = "",
  panelStyle,
  size,
}: ModalProps) {
  // O portal sai para o <body>, fora do wrapper do módulo: sem reaplicar o
  // escopo o modal voltava ao acento por omissão.
  const moduleScope = useModuleScope();
  const hasCustomMaxWidth = /(^|\s)(sm:|md:|lg:|xl:)?max-w-/.test(className);
  const sizeClass = size ? MODAL_SIZES[size] : hasCustomMaxWidth ? "" : "sm:max-w-[32rem]";

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (isOpen) {
      document.body.style.overflow = "hidden";
      window.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.body.style.overflow = "unset";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen || typeof document === "undefined") return null;

  return createPortal(
    <div
      className={`${moduleScope} animate-fade-in fixed inset-0 z-(--z-modal-backdrop) flex items-end justify-center bg-black/75 p-0 backdrop-blur-xs sm:items-center sm:p-6`}
      onClick={onClose}
      aria-modal="true"
      role="dialog"
    >
      <div
        className={`animate-slide-up bg-surface text-text-primary border-module-accent/40 relative flex max-h-[90dvh] w-full flex-col overflow-hidden border-2 shadow-2xl ${sizeClass} ${className}`}
        style={{
          clipPath: "polygon(0 0, calc(100% - 20px) 0, 100% 20px, 100% 100%, 0 100%)",
          ...panelStyle,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Faixa tracejada diagonal no topo */}
        <div className="bg-42-stripe h-1.5 w-full" />

        {/* Modal Header */}
        <div className="border-border bg-module-deep flex items-start justify-between gap-4 border-b p-4 text-white sm:p-5">
          <div className="min-w-0">
            <h2 className="flex items-center gap-1 text-sm font-black tracking-tight break-words text-white uppercase sm:text-base">
              <span className="text-module-deep-accent">_</span>
              {title}
            </h2>
            {description && (
              <p className="text-module-deep-fg mt-1 text-xs leading-relaxed">{description}</p>
            )}
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            aria-label="Fechar modal"
            className="text-module-deep-accent hover:bg-module-mid/40 shrink-0 p-1!"
          >
            <Icon name="X" size="sm" className="text-white" />
          </Button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">{children}</div>

        {/* Modal Footer */}
        {footer && (
          <div className="border-border bg-secondary/30 flex flex-wrap items-center justify-end gap-3 border-t p-3 sm:p-4">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
