"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "./Icon";
import { useModuleScope } from "./ModuleScope";

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  className?: string;
  variant?: "default" | "underlined";
}

/**
 * Custom-styled select dropdown adhering to 42 Luanda Brand System.
 * Replaces the native <select> popup (which can't be themed cross-browser)
 * with a panel that matches the app's dark surface + the module's accent.
 *
 * The panel is rendered through a portal into document.body: a parent with
 * `clip-path` (e.g. Card's cutCorner) clips absolutely-positioned children
 * even when they overflow, so an in-place popover gets cut off. Portaling
 * out, like Modal.tsx already does, avoids that entirely.
 */
export function Select({
  value,
  onChange,
  options,
  className = "",
  variant = "default",
}: SelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [position, setPosition] = useState<{ top: number; left: number; width: number } | null>(
    null,
  );
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const selected = options.find((option) => option.value === value);
  // O painel sai por portal para o <body>: reaplicar o escopo do módulo para
  // não perder o acento (ver ModuleScope).
  const moduleScope = useModuleScope();

  const openDropdown = () => {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (rect) {
      setPosition({ top: rect.bottom + 4, left: rect.left, width: rect.width });
    }
    setIsOpen(true);
  };

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (triggerRef.current?.contains(target) || panelRef.current?.contains(target)) return;
      setIsOpen(false);
    };
    // Scrolling the options list itself also fires a (capture-phase) scroll
    // event on window; only close when the page behind the dropdown scrolls,
    // otherwise the panel would close the moment the user tries to scroll it.
    const handleReposition = (event: Event) => {
      const target = event.target as Node;
      if (panelRef.current?.contains(target)) return;
      setIsOpen(false);
    };

    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("scroll", handleReposition, true);
    window.addEventListener("resize", handleReposition);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("scroll", handleReposition, true);
      window.removeEventListener("resize", handleReposition);
    };
  }, [isOpen]);

  return (
    <div className={`relative ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => (isOpen ? setIsOpen(false) : openDropdown())}
        className={`text-text-primary focus:border-module-accent flex h-9 w-full items-center justify-between text-xs transition-colors focus:outline-none ${
          variant === "underlined"
            ? "border-border/60 hover:border-module-accent rounded-none border-b-2 bg-transparent px-1 py-1.5"
            : "bg-surface border-border hover:border-module-accent rounded-sm border px-3"
        }`}
      >
        <span className="truncate">{selected?.label ?? "Selecionar"}</span>
        <Icon
          name="ChevronDown"
          size="xs"
          className={`text-text-muted shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`}
        />
      </button>

      {isOpen &&
        position &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={panelRef}
            className={`${moduleScope} scrollbar-42 animate-slide-down border-border bg-surface fixed z-[var(--z-popover)] max-h-72 overflow-y-auto rounded-md border shadow-lg`}
            style={{ top: position.top, left: position.left, width: position.width }}
          >
            {options.map((option) => {
              const isSelected = option.value === value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => {
                    onChange(option.value);
                    setIsOpen(false);
                  }}
                  className={`flex w-full items-center gap-2 px-3 py-2 text-left text-sm transition-colors ${
                    isSelected
                      ? "bg-module-accent/10 text-module-accent font-bold"
                      : "text-text-primary hover:bg-module-mid/15"
                  }`}
                >
                  <Icon
                    name="Check"
                    size="xs"
                    className={isSelected ? "opacity-100" : "opacity-0"}
                  />
                  {option.label}
                </button>
              );
            })}
          </div>,
          document.body,
        )}
    </div>
  );
}
