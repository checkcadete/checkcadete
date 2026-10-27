"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "./Icon";
import { Button } from "./Button";

export type ToastVariant = "info" | "success" | "warning" | "error";

export interface ToastProps {
  id?: string;
  variant?: ToastVariant;
  title: string;
  message?: string;
  onClose?: () => void;
  /** Milissegundos até fechar sozinho. 0 ou negativo mantém-no aberto. */
  duration?: number;
}

/** Tempo suficiente para ler uma linha sem interromper o trabalho do staff. */
const DEFAULT_TOAST_DURATION_MS = 4000;

const variantConfig: Record<ToastVariant, { icon: string; style: string }> = {
  info: {
    icon: "Info",
    style: "border-info text-info",
  },
  success: {
    icon: "CheckCircle2",
    style: "border-success text-success",
  },
  warning: {
    icon: "AlertTriangle",
    style: "border-warning text-warning",
  },
  error: {
    icon: "XCircle",
    style: "border-error text-error",
  },
};

/**
 * Standardized Toast notification component
 * - Radius: var(--radius-md)
 * - Elevation: Shadow MD
 * - Motion: Spring slide-in-right animation
 */
export function Toast({
  variant = "info",
  title,
  message,
  onClose,
  duration = DEFAULT_TOAST_DURATION_MS,
}: ToastProps) {
  const config = variantConfig[variant];
  const [isPaused, setIsPaused] = useState(false);

  // Guardado numa ref para que o temporizador não reinicie a cada render do
  // componente pai: nos ecrãs que usam Toast o onClose é uma arrow inline,
  // recriada em todos os renders.
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const canAutoClose = Boolean(onClose);

  useEffect(() => {
    if (!canAutoClose || duration <= 0 || isPaused) return;
    const timer = setTimeout(() => onCloseRef.current?.(), duration);
    return () => clearTimeout(timer);
    // `title` e `message` reiniciam a contagem: um toast novo com o mesmo
    // componente montado merece o tempo de leitura completo.
  }, [duration, isPaused, canAutoClose, title, message]);

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      className={`gap-md p-md bg-surface text-text-primary fixed top-4 right-4 z-[var(--z-toast)] flex w-[calc(100vw-2rem)] max-w-[24rem] items-start rounded-[var(--radius-md)] border-l-4 shadow-md ${config.style} animate-toast-enter border-border border-t border-r border-b select-none`}
      role="alert"
      // Não desaparecer enquanto está a ser lido ou com o teclado em foco.
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocusCapture={() => setIsPaused(true)}
      onBlurCapture={() => setIsPaused(false)}
    >
      <div className="mt-2xs">
        <Icon name={config.icon} size="md" />
      </div>
      <div className="flex-1">
        <h4 className="text-label-lg text-text-primary font-semibold">{title}</h4>
        {message && <p className="text-caption-lg mt-2xs text-text-secondary">{message}</p>}
      </div>
      {onClose && (
        <Button
          variant="ghost"
          size="sm"
          onClick={onClose}
          className="!p-2xs text-text-muted"
          aria-label="Fechar notificacao"
        >
          <Icon name="X" size="xs" />
        </Button>
      )}
    </div>,
    document.body,
  );
}
