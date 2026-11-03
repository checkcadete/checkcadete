import React from "react";
import { Icon } from "@/components/common/Icon";

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  /** "lg" alarga o modal e torna o conteúdo rolável (para documentos longos). */
  size?: "md" | "lg";
}

export function Modal({ isOpen, onClose, title, children, size = "md" }: ModalProps) {
  const isLarge = size === "lg";

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-purple-deep/80 backdrop-blur-sm animate-fade-in">
      <div className={`bg-purple-deep border border-lavender/20 w-full shadow-2xl rounded-sm overflow-hidden relative group max-h-[90dvh] flex flex-col ${isLarge ? "max-w-3xl" : "max-w-md"}`}>
        <div className="bg-42-stripe h-1.5 w-full" />
        <div className="absolute top-0 bottom-0 left-0 w-1.5 bg-turquoise" />
        
        <div className="p-4 sm:p-6 space-y-4 flex flex-col min-h-0">
          <div className="flex items-center justify-between gap-3 border-b border-lavender/10 pb-3">
            <h3 className="font-heading font-black text-base sm:text-lg text-white uppercase flex min-w-0 items-center gap-2 break-words">
              <span className="text-turquoise">_</span>{title}
            </h3>
            <button
              onClick={onClose}
              className="shrink-0 text-lavender/60 hover:text-turquoise transition-colors"
            >
              <Icon name="X" size="sm" />
            </button>
          </div>

          <div className={`pt-2 overflow-y-auto min-h-0 ${isLarge ? "pr-2" : ""}`}>{children}</div>
        </div>
      </div>
    </div>
  );
}
