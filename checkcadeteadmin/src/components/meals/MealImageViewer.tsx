"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import { Icon } from "@/components/ui/Icon";

export interface MealImageViewerProps {
  /** URL da foto; null fecha o visualizador. */
  imageUrl: string | null;
  title?: string;
  onClose: () => void;
}

/**
 * Visualizador em ecrã inteiro da foto de uma refeição. Mostra a imagem
 * completa (sem recorte), fecha com Escape, clique fora ou no botão.
 */
export function MealImageViewer({ imageUrl, title, onClose }: MealImageViewerProps) {
  const isOpen = Boolean(imageUrl);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = "unset";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!imageUrl || typeof document === "undefined") return null;

  return createPortal(
    <div
      className="animate-fade-in fixed inset-0 z-[var(--z-modal-backdrop)] flex flex-col bg-black/90 backdrop-blur-xs"
      onClick={onClose}
      aria-modal="true"
      role="dialog"
      aria-label={title ? `Foto de ${title}` : "Foto da refeição"}
    >
      <div
        className="flex items-center justify-between gap-4 p-4 text-white"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="truncate text-sm font-black tracking-tight uppercase">
          <span className="text-[#14E8C4]">_</span>
          {title ?? "Foto da refeição"}
        </h2>
        <div className="flex shrink-0 items-center gap-2">
          <a
            href={imageUrl}
            target="_blank"
            rel="noopener noreferrer"
            download
            className="flex items-center gap-1 p-2 text-xs font-bold text-[#14E8C4] uppercase hover:text-white"
          >
            <Icon name="Download" size="sm" />
            <span className="hidden sm:inline">Abrir original</span>
          </a>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="p-2 text-[#14E8C4] hover:text-white"
          >
            <Icon name="X" size="md" />
          </button>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 items-center justify-center p-4 pt-0">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={imageUrl}
          alt={title ?? "Foto da refeição"}
          className="max-h-full max-w-full object-contain shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        />
      </div>
    </div>,
    document.body,
  );
}
