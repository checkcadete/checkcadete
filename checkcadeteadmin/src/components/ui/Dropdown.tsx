"use client";

import React, { useState, useRef, useEffect } from "react";
import { Icon } from "./Icon";

export interface DropdownItem {
  id: string;
  label: string;
  icon?: string;
  destructive?: boolean;
  onClick?: () => void;
}

export interface DropdownProps {
  trigger: React.ReactNode;
  items: DropdownItem[];
  align?: "left" | "right";
}

/**
 * Standardized Dropdown component
 * - Radius: var(--radius-dropdown) (md: 8px)
 * - Elevation: Shadow MD
 * - Motion: Fast slide-down-fade animation
 */
export function Dropdown({ trigger, items, align = "left" }: DropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className="relative inline-block text-left" ref={dropdownRef}>
      <div onClick={() => setIsOpen((prev) => !prev)} className="cursor-pointer">
        {trigger}
      </div>

      {isOpen && (
        <div
          className={`mt-2xs p-2xs animate-slide-down border-border bg-surface text-text-primary absolute z-[var(--z-dropdown)] w-48 rounded-[var(--radius-dropdown)] border shadow-md ${align === "right" ? "right-0" : "left-0"} `}
        >
          {items.map((item) => (
            <button
              key={item.id}
              onClick={() => {
                item.onClick?.();
                setIsOpen(false);
              }}
              className={`gap-sm px-sm py-xs text-body-sm flex w-full cursor-pointer items-center rounded-[var(--radius-sm)] text-left transition-colors duration-150 ${
                item.destructive
                  ? "text-error hover:bg-error/10"
                  : "text-text-primary hover:bg-secondary"
              } `}
            >
              {item.icon && <Icon name={item.icon} size="sm" />}
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
